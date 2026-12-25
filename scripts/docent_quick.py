#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""성경 도슨트 — Firestore(bible_docent_*) 콘텐츠 업로드·조회 CLI.

    python3 scripts/docent_quick.py get bible_docent_items/r01
    python3 scripts/docent_quick.py push r01_docent.json     # bible_docent_items/<id>
    python3 scripts/docent_quick.py catalog catalog.json     # bible_docent_meta/catalog
    python3 scripts/docent_quick.py progress dohyeob         # bible_docent_progress/<uid>
    python3 scripts/docent_quick.py users                    # bible_docent_users 조회

원칙
- 도슨트 콘텐츠는 기존 bible-recipe(bible_recipe_*)와 섞이지 않도록 bible_docent_* 컬렉션에만 둔다.
- 문서 하나는 1MB 미만. quote 는 개역한글(1961), 배경 출처는 표준 주석·어휘집만.
- 문서 전체를 교체할 때는 최상위 키를 updateMask.fieldPaths 로 모두 지정한다(PATCH).
"""
import argparse, json, sys
import urllib.parse, urllib.request

PROJECT = "fitness-log-bf1c3"
API_KEY = "AIzaSyAVvDRCQcVwuEeR61Nwb_sHtRiHk9pBIqU"
BASE = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents"
DOC_PREFIX = f"projects/{PROJECT}/databases/(default)/documents/"


def to_fs(v):
    if v is None:
        return {"nullValue": None}
    if isinstance(v, bool):
        return {"booleanValue": v}
    if isinstance(v, int):
        return {"integerValue": str(v)}
    if isinstance(v, float):
        return {"doubleValue": v}
    if isinstance(v, str):
        return {"stringValue": v}
    if isinstance(v, list):
        return {"arrayValue": {"values": [to_fs(x) for x in v]}}
    if isinstance(v, dict):
        return {"mapValue": {"fields": {k: to_fs(x) for k, x in v.items()}}}
    raise TypeError(type(v))


def from_fs(v):
    if not isinstance(v, dict):
        return v
    if "stringValue" in v:
        return v["stringValue"]
    if "integerValue" in v:
        return int(v["integerValue"])
    if "doubleValue" in v:
        return float(v["doubleValue"])
    if "booleanValue" in v:
        return bool(v["booleanValue"])
    if "nullValue" in v:
        return None
    if "timestampValue" in v:
        return v["timestampValue"]
    if "mapValue" in v:
        return {k: from_fs(x) for k, x in (v["mapValue"].get("fields") or {}).items()}
    if "arrayValue" in v:
        return [from_fs(x) for x in (v["arrayValue"].get("values") or [])]
    return None


def fs_get(path):
    req = urllib.request.Request(f"{BASE}/{path}?key={API_KEY}", headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            doc = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise SystemExit(f"GET {path} 실패 {e.code}: {e.read().decode()[:300]}")
    return {k: from_fs(v) for k, v in (doc.get("fields") or {}).items()}


def fs_put(path, obj, mask=None):
    body = {"fields": {k: to_fs(v) for k, v in obj.items()}}
    q = f"key={API_KEY}"
    if mask:
        for m in mask:
            q += "&updateMask.fieldPaths=" + urllib.parse.quote(m)
    req = urllib.request.Request(f"{BASE}/{path}?{q}", data=json.dumps(body).encode("utf-8"),
                                 headers={"Content-Type": "application/json"}, method="PATCH")
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"PATCH {path} 실패 {e.code}: {e.read().decode()[:400]}")


def fs_list(coll):
    req = urllib.request.Request(f"{BASE}/{coll}?key={API_KEY}&pageSize=100",
                                 headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=40) as r:
        doc = json.loads(r.read().decode("utf-8"))
    out = []
    for d in doc.get("documents", []):
        out.append({"id": d["name"].split("/")[-1],
                    "data": {k: from_fs(v) for k, v in (d.get("fields") or {}).items()}})
    return out


def cmd_get(a):
    doc = fs_get(a.path)
    print(json.dumps(doc, ensure_ascii=False, indent=1) if doc else "(없음)")


def cmd_push(a):
    doc = json.load(open(a.file, encoding="utf-8"))
    rid = doc.get("id")
    if not rid:
        raise SystemExit("id 가 없습니다.")
    body = json.dumps(doc, ensure_ascii=False).encode("utf-8")
    if len(body) >= 1_000_000:
        raise SystemExit(f"문서가 1MB 를 넘습니다: {len(body)} bytes")
    fs_put(f"bible_docent_items/{rid}", doc, mask=list(doc.keys()))
    print(f"저장: bible_docent_items/{rid} ({len(body)} bytes, refs {len(doc.get('refs', []))})")


def cmd_catalog(a):
    doc = json.load(open(a.file, encoding="utf-8"))
    fs_put("bible_docent_meta/catalog", doc, mask=list(doc.keys()))
    print("저장: bible_docent_meta/catalog")


def cmd_progress(a):
    doc = fs_get(f"bible_docent_progress/{a.uid}")
    print(json.dumps(doc, ensure_ascii=False, indent=1) if doc else "(없음)")


def cmd_users(a):
    for u in fs_list("bible_docent_users"):
        d = u["data"]
        print(f"{u['id']:<16} {d.get('nickname',''):<10} {d.get('createdAt','')}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("get"); p.add_argument("path"); p.set_defaults(fn=cmd_get)
    p = sub.add_parser("push"); p.add_argument("file"); p.set_defaults(fn=cmd_push)
    p = sub.add_parser("catalog"); p.add_argument("file"); p.set_defaults(fn=cmd_catalog)
    p = sub.add_parser("progress"); p.add_argument("uid"); p.set_defaults(fn=cmd_progress)
    p = sub.add_parser("users"); p.set_defaults(fn=cmd_users)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
