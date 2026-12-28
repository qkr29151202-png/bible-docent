Local vendor bundle for bible-docent 3D viewers (no external CDN at runtime)

- three.module.min.js        Three.js r170 (MIT, see three-LICENSE.txt)
- GLTFLoader.js              three r170 examples/jsm/loaders/GLTFLoader.js (import path patched to ./three.module.min.js, ../utils/BufferGeometryUtils.js -> ./BufferGeometryUtils.js)
- DRACOLoader.js             three r170 examples/jsm/loaders/DRACOLoader.js (import path patched to ./three.module.min.js)
- BufferGeometryUtils.js     three r170 examples/jsm/utils/BufferGeometryUtils.js (import path patched to ./three.module.min.js)
- draco/draco_decoder.js | draco_decoder.wasm | draco_wasm_wrapper.js   Google Draco glTF decoder (Apache-2.0, bundled with three r170 examples/jsm/libs/draco/gltf)
