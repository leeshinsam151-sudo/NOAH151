// 고퀄리티 스타일 도구: 툰 셰이딩 + 윤곽선
window.BF = window.BF || {};

BF.toonGradient = (function () {
  let tex = null;
  return function () {
    if (tex) return tex;
    const data = new Uint8Array([105, 105, 105, 180, 180, 180, 240, 240, 240]);
    tex = new THREE.DataTexture(data, 3, 1, THREE.RGBFormat);
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  };
})();

BF.toon = function (color, o) {
  return new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: BF.toonGradient() }, o || {}));
};

BF.OUTLINE_COLOR = '#1A2B3C';
BF._outlineMat = null;
// 메시 뒤에 살짝 큰 뒷면 메시를 붙여 만화 같은 윤곽선을 그린다
BF.outline = function (mesh, thickness) {
  thickness = thickness === undefined ? 0.035 : thickness;
  if (!BF._outlineMat) BF._outlineMat = new THREE.MeshBasicMaterial({ color: BF.OUTLINE_COLOR, side: THREE.BackSide });
  const g = mesh.geometry;
  g.computeBoundingBox();
  const s = new THREE.Vector3();
  g.boundingBox.getSize(s);
  const o = new THREE.Mesh(g, BF._outlineMat);
  o.scale.set(1 + 2 * thickness / Math.max(s.x, 0.01), 1 + 2 * thickness / Math.max(s.y, 0.01), 1 + 2 * thickness / Math.max(s.z, 0.01));
  o.raycast = () => {};
  mesh.add(o);
  return mesh;
};

// 툰 재질 메시 + 윤곽선 한 번에
BF.part = function (geo, color, parent, x, y, z, opts) {
  opts = opts || {};
  const m = new THREE.Mesh(geo, opts.material || BF.toon(color, opts.mat));
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = opts.shadow !== false;
  m.receiveShadow = true;
  if (opts.outline !== false) BF.outline(m, opts.thick);
  if (parent) parent.add(m);
  return m;
};
