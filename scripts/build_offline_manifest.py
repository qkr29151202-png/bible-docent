#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""성경 도슨트 — 오프라인 매니페스트(assets/offline-manifest.json) + sw.js 앱 셸 목록 자동 생성.

사용:
    python3 scripts/build_offline_manifest.py            # 생성·갱신
    python3 scripts/build_offline_manifest.py --check    # 누락·불일치 검사만 (CI/검증용, 쓰기 없음)

- 버전은 index.html 의 <meta name="app-version" content="YYYYMMDD-HHMM"> 을 그대로 쓴다.
- 분류(kind)
    shell : 앱 껍데기 — index.html, manifest.json, 아이콘, assets/*.js, assets/photo_hotspots.json,
            assets/vendor/**, assets/maps/*.js·*.json            → 캐시 bd-shell-<version> (버전마다 교체)
    media : 콘텐츠 — assets/audio, assets/art, assets/geo, assets/terrain(전부), assets/models,
            assets/maps/*.webp                                  → 캐시 bd-media-v1 (업데이트해도 유지)
- 같은 내용이 sw.js 의 SW_VERSION · SHELL_PRECACHE 에도 들어간다.
"""
import argparse
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST_REL = 'assets/offline-manifest.json'
SW_REL = 'sw.js'
INDEX_REL = 'index.html'

SHELL_ROOT_FILES = [
    'index.html',
    'manifest.json',
    'apple-touch-icon.png',
    'favicon-32.png',
    'icon-192.png',
    'icon-512.png',
    'icon-1024.png',
]
SHELL_ASSET_FILES = [
    'assets/artifact3d.js',
    'assets/creation3d.js',
    'assets/photo_hotspot.js',
    'assets/terrain3d.js',
    'assets/photo_hotspots.json',
]
SHELL_DIRS = [
    'assets/vendor',   # three.module.min.js · GLTFLoader · DRACOLoader · draco/*.js,.wasm
]
MAP_SHELL_EXT = ('.js', '.json')

MEDIA_DIRS = [
    'assets/audio',
    'assets/art',
    'assets/geo',
    'assets/terrain',
    'assets/models',
]
MAP_MEDIA_EXT = ('.webp',)

SKIP_EXT = ('.txt', '.md', '.pyc')
SKIP_NAMES = ('.DS_Store', 'Thumbs.db', 'offline-manifest.json')


def read_index_version():
    html = open(os.path.join(ROOT, INDEX_REL), encoding='utf-8').read()
    m = re.search(r'<meta\s+name=["\']app-version["\']\s+content=["\']([^"\']+)["\']', html)
    if not m:
        m = re.search(r'<meta\s+content=["\']([^"\']+)["\']\s+name=["\']app-version["\']', html)
    if not m:
        raise SystemExit('index.html 에서 <meta name="app-version"> 를 찾지 못했습니다.')
    return m.group(1)


def posix_rel(path):
    return path.replace(os.sep, '/')


def walk_files(rel_dir):
    base = os.path.join(ROOT, rel_dir)
    out = []
    if not os.path.isdir(base):
        return out
    for dirpath, dirnames, filenames in os.walk(base):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith('.') and d != '__pycache__')
        for fn in sorted(filenames):
            if fn.startswith('.') or fn in SKIP_NAMES:
                continue
            if fn.lower().endswith(SKIP_EXT):
                continue
            full = os.path.join(dirpath, fn)
            out.append(posix_rel(os.path.relpath(full, ROOT)))
    return sorted(out)


def collect(version):
    files = []
    seen = set()

    def add(url, kind):
        if url in seen:
            return
        full = os.path.join(ROOT, url)
        if not os.path.isfile(full):
            raise SystemExit('매니페스트 파일이 실제로 없습니다: ' + url)
        seen.add(url)
        files.append({'url': url, 'bytes': os.path.getsize(full), 'kind': kind})

    # 1) 앱 셸
    for u in SHELL_ROOT_FILES:
        add(u, 'shell')
    for u in SHELL_ASSET_FILES:
        add(u, 'shell')
    for d in SHELL_DIRS:
        for u in walk_files(d):
            add(u, 'shell')
    for u in walk_files('assets/maps'):
        if u.lower().endswith(MAP_SHELL_EXT):
            add(u, 'shell')
    # 2) 미디어 — 오디오 먼저, 그다음 art·geo·maps(webp)·terrain·models 순
    order = ['assets/audio', 'assets/art', 'assets/geo', 'assets/terrain', 'assets/models']
    for d in order:
        for u in walk_files(d):
            add(u, 'media')
    for u in walk_files('assets/maps'):
        if u.lower().endswith(MAP_MEDIA_EXT):
            add(u, 'media')

    shell = [f for f in files if f['kind'] == 'shell']
    media = [f for f in files if f['kind'] == 'media']
    man = {
        'name': '성경 도슨트 오프라인 매니페스트',
        'version': version,
        'generatedAt': datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%dT%H:%M:%S+09:00'),
        'totalBytes': sum(f['bytes'] for f in files),
        'count': len(files),
        'shell': {'count': len(shell), 'bytes': sum(f['bytes'] for f in shell)},
        'media': {'count': len(media), 'bytes': sum(f['bytes'] for f in media)},
        'files': files,
    }
    return man


def render_sw(sw_src, version, shell_urls):
    src = sw_src
    src, n1 = re.subn(r"const SW_VERSION = '[^']*';", "const SW_VERSION = '%s';" % version, src, count=1)
    if n1 != 1:
        raise SystemExit('sw.js 에서 SW_VERSION 줄을 찾지 못했습니다.')
    block = '/* __SHELL_PRECACHE_START__ */\nconst SHELL_PRECACHE = ' + json.dumps(shell_urls, ensure_ascii=False) + ';\n/* __SHELL_PRECACHE_END__ */'
    src, n2 = re.subn(r'/\* __SHELL_PRECACHE_START__ \*/.*?/\* __SHELL_PRECACHE_END__ \*/', lambda m: block, src, count=1, flags=re.S)
    if n2 != 1:
        raise SystemExit('sw.js 에서 SHELL_PRECACHE 마커를 찾지 못했습니다.')
    return src


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true', help='검사만 (파일 쓰지 않음)')
    ap.add_argument('--version', default='', help='버전 강제 지정 (기본: index.html app-version)')
    args = ap.parse_args()

    version = args.version or read_index_version()
    man = collect(version)

    man_path = os.path.join(ROOT, MANIFEST_REL)
    sw_path = os.path.join(ROOT, SW_REL)
    sw_src = open(sw_path, encoding='utf-8').read()
    shell_urls = [f['url'] for f in man['files'] if f['kind'] == 'shell']
    sw_new = render_sw(sw_src, version, shell_urls)
    man_json = json.dumps(man, ensure_ascii=False, indent=1) + '\n'

    if args.check:
        errors = []
        old = None
        if os.path.isfile(man_path):
            old = json.load(open(man_path, encoding='utf-8'))
        else:
            errors.append('매니페스트 파일이 없습니다: ' + MANIFEST_REL)
        if old is not None:
            old_urls = [f['url'] for f in old.get('files', [])]
            new_urls = [f['url'] for f in man['files']]
            missing = [f['url'] for f in man['files'] if not os.path.isfile(os.path.join(ROOT, f['url']))]
            gone = [u for u in old_urls if u not in set(new_urls)]
            extra = [u for u in new_urls if u not in set(old_urls)]
            if missing:
                errors.append('누락 파일 %d건: %s' % (len(missing), ', '.join(missing[:5])))
            if gone:
                errors.append('사라진 파일 %d건: %s' % (len(gone), ', '.join(gone[:5])))
            if extra:
                errors.append('새 파일 %d건이 매니페스트에 없음: %s' % (len(extra), ', '.join(extra[:5])))
            if old.get('version') != version:
                errors.append('버전 불일치: manifest %s vs index %s' % (old.get('version'), version))
            if old.get('totalBytes') != man['totalBytes'] or old.get('count') != man['count']:
                errors.append('크기/개수 불일치: manifest %s/%s vs 실제 %s/%s' % (
                    old.get('totalBytes'), old.get('count'), man['totalBytes'], man['count']))
            if 'SW_VERSION = \'%s\'' % version not in sw_src:
                errors.append('sw.js SW_VERSION 이 index.html app-version 과 다릅니다.')
            m = re.search(r'const SHELL_PRECACHE = (\[.*?\]);', sw_src, re.S)
            cur_shell = json.loads(m.group(1)) if m else []
            if cur_shell != shell_urls:
                errors.append('sw.js SHELL_PRECACHE 가 manifest 와 다릅니다.')
        if errors:
            print('FAIL')
            for e in errors:
                print(' -', e)
            return 1
        print('OK manifest %s · %d files · %.1fMB (shell %d / media %d)' % (
            man['version'], man['count'], man['totalBytes'] / 1048576.0, man['shell']['count'], man['media']['count']))
        return 0

    with open(man_path, 'w', encoding='utf-8') as f:
        f.write(man_json)
    if sw_new != sw_src:
        with open(sw_path, 'w', encoding='utf-8') as f:
            f.write(sw_new)
    print('WROTE %s · version %s · %d files · %.1fMB (%.0f bytes) · shell %d (%.1fMB) · media %d (%.1fMB)' % (
        MANIFEST_REL, version, man['count'], man['totalBytes'] / 1048576.0, man['totalBytes'],
        man['shell']['count'], man['shell']['bytes'] / 1048576.0,
        man['media']['count'], man['media']['bytes'] / 1048576.0))
    print('UPDATED %s · SW_VERSION %s · SHELL_PRECACHE %d' % (SW_REL, version, len(shell_urls)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
