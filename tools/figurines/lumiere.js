/* Plateau de prise de vue commun aux outils de ce dossier : mêmes lampes, mêmes ombres et même courbe de film
   que le champion du menu (menu3d.js, render3d.js). Cadre de 2 unités de haut, centré à 0,9, fond transparent. */
window.LuxStudio = function (T, size) {
  LuxRender.patch(T);
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.CustomToneMapping; R.toneMappingExposure = 1.2;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.setClearColor(0, 0); R.setPixelRatio(1); R.setSize(size, size, false);
  document.body.append(R.domElement);
  const S = new T.Scene();
  S.add(new T.HemisphereLight(0xcfe6ff, 0x4a4a68, 0.86));
  const key = new T.DirectionalLight(0xfff0d8, 1.9); key.position.set(-2.4, 4.6, 3.8); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, bottom: -1.8, top: 2.4, near: 0.5, far: 14 });
  key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5;
  const rim = new T.DirectionalLight(0x4fdcff, 2.1); rim.position.set(3.0, 2.8, -3.2);
  const bord = new T.DirectionalLight(0xffffff, 0.6); bord.position.set(-3.2, 2.2, -2.6);
  S.add(key, rim, bord);
  const cam = new T.PerspectiveCamera(18, 1, 0.1, 40), d = 1 / Math.tan(9 * Math.PI / 180);
  cam.position.set(0, 0.9 + d * Math.sin(0.12), d * Math.cos(0.12)); cam.lookAt(0, 0.9, 0);
  const L = new window.__GLTFLoader(); L.setMeshoptDecoder(window.__MeshoptDecoder);
  /* champion prêt à poser, à sa taille ; PRINCE garde sa guitare */
  async function champion(id) {
    const a = LuxAnim.create(T, (await L.loadAsync("/models/" + id + "-rig.glb")).scene, id, "");
    a.root.scale.setScalar(a.def.height); a.root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    if (a.clips.solo) { const g = LuxAnim.guitar.mesh(T); g.scale.setScalar(LuxAnim.guitar.hold(a, g, "play")); }
    return a;
  }
  return { R, S, cam, champion };
};
/* attend les bibliothèques, puis lance la prise de vue */
window.LuxStudio.pret = function (go, say) {
  const wait = setInterval(() => {
    if (!window.__THREE_MOD || !window.__GLTFLoader || !window.__MeshoptDecoder) return;
    clearInterval(wait);
    go(window.__THREE_MOD).catch((e) => say("Erreur : " + e.message));
  }, 100);
};
