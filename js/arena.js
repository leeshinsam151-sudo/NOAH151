// 경기장(맵) 만들기
// 맵은 데이터로 정의한다. 소품 위치는 -1~1 비율 좌표라서 인원수에 맞춰 맵 크기를 바꿔도 그대로 늘어난다.
window.BF = window.BF || {};

// 인원수에 따른 맵 크기 (가로 w, 세로 d)
BF.mapSize = function (players) {
  if (players <= 2) return { w: 30, d: 20 };
  if (players <= 4) return { w: 36, d: 24 };
  if (players <= 6) return { w: 42, d: 28 };
  return { w: 48, d: 32 };
};

BF.MAPS = {
  pool: {
    name: '수영장 공원',
    sky: '#A8DDF3', ground: '#8FCB7E',
    floor: ['#F7EFD9', '#EFE2C2', '#E3D2AA'],
    wall: '#5A7891', wallCap: '#7F9AB0',
    // 출발점 (비율 좌표)
    spawns: [{ x: -0.8, z: 0 }, { x: 0.8, z: 0 }],
    props: [
      { type: 'pool', x: 0, z: 0, w: 5.6, d: 5.6 },
      { type: 'crate', x: -0.53, z: -0.5, s: 1.8 },
      { type: 'crate', x: -0.53, z: 0.5, s: 1.8 },
      { type: 'crate', x: 0.53, z: -0.5, s: 1.8 },
      { type: 'crate', x: 0.53, z: 0.5, s: 1.8 },
      { type: 'crate', x: 0, z: -0.75, s: 1.8 },
      { type: 'crate', x: 0, z: 0.75, s: 1.8 },
      { type: 'crate', x: -0.23, z: 0, s: 1.2 },
      { type: 'crate', x: 0.23, z: 0, s: 1.2 },
      { type: 'tree', x: -0.9, z: -0.85 },
      { type: 'tree', x: 0.9, z: -0.85 },
      { type: 'tree', x: -0.9, z: 0.85 },
      { type: 'tree', x: 0.9, z: 0.85 }
    ]
  }
};

BF.makeTexture = function (draw, size) {
  size = size || 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
};

// scene에 맵을 만들고 충돌 정보를 돌려준다.
// obstacles: { minX, maxX, minZ, maxZ, h, blocksBalloon }  (h는 높이, 이보다 높이 나는 풍선은 통과)
BF.buildArena = function (scene, mapId, players) {
  const T = THREE;
  const def = BF.MAPS[mapId];
  const size = BF.mapSize(players);
  const hw = size.w / 2, hd = size.d / 2;
  const obstacles = [];
  const meshes = []; // 조준 레이캐스트 대상
  const animated = [];
  const mat = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  const add = (mesh, x, y, z, parent) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    (parent || scene).add(mesh);
    return mesh;
  };
  const block = (x, z, w, d, h, blocksBalloon) =>
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h, blocksBalloon });

  scene.background = new T.Color(def.sky);
  scene.fog = new T.Fog(def.sky, 45, 90);

  // 바닥
  const floorTex = BF.makeTexture((g, s) => {
    g.fillStyle = def.floor[0]; g.fillRect(0, 0, s, s);
    g.fillStyle = def.floor[1]; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = def.floor[2]; g.lineWidth = 2; g.strokeRect(0, 0, s, s);
  });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
  floorTex.repeat.set(size.w / 2, size.d / 2);
  const floor = new T.Mesh(new T.PlaneGeometry(size.w, size.d), mat('#ffffff', { map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  meshes.push(floor);
  const ground = new T.Mesh(new T.PlaneGeometry(200, 200), mat(def.ground));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  // 둘레 벽
  const wallM = mat(def.wall), capM = mat(def.wallCap);
  [[0, -hd - 0.5, size.w + 2, 1], [0, hd + 0.5, size.w + 2, 1], [-hw - 0.5, 0, 1, size.d], [hw + 0.5, 0, 1, size.d]].forEach(([x, z, w, d]) => {
    meshes.push(add(new T.Mesh(new T.BoxGeometry(w, 1.4, d), wallM), x, 0.7, z));
    add(new T.Mesh(new T.BoxGeometry(w + 0.2, 0.2, d + 0.2), capM), x, 1.5, z);
    block(x, z, w, d, 1.6, true);
  });

  const crateTex = BF.makeTexture((g, s) => {
    g.fillStyle = '#C98B4B'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#9A6430'; g.lineWidth = 10; g.strokeRect(5, 5, s - 10, s - 10);
    g.lineWidth = 8; g.beginPath();
    g.moveTo(10, 10); g.lineTo(s - 10, s - 10); g.moveTo(s - 10, 10); g.lineTo(10, s - 10);
    g.stroke();
  });
  const crateM = mat('#ffffff', { map: crateTex });

  def.props.forEach((p, i) => {
    const x = p.x * hw, z = p.z * hd;
    if (p.type === 'crate') {
      const c = add(new T.Mesh(new T.BoxGeometry(p.s, p.s, p.s), crateM), x, p.s / 2, z);
      meshes.push(c);
      block(x, z, p.s, p.s, p.s, true);
    } else if (p.type === 'tree') {
      add(new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 1.2, 8), mat('#9A6430')), x, 0.6, z);
      meshes.push(add(new T.Mesh(new T.IcosahedronGeometry(0.9, 0), mat('#5DAE63', { flatShading: true })), x, 1.7, z));
      block(x, z, 0.6, 0.6, 2.6, true);
    } else if (p.type === 'pool') {
      // 수영장: 사람은 못 지나가고 물풍선은 위로 지나간다
      const g = new T.Group();
      g.position.set(x, 0, z);
      scene.add(g);
      const rimM = mat('#FFFFFF');
      const iw = p.w - 1, id = p.d - 1;
      [[0, -p.d / 2 + 0.3, p.w, 0.6], [0, p.d / 2 - 0.3, p.w, 0.6], [-p.w / 2 + 0.3, 0, 0.6, id], [p.w / 2 - 0.3, 0, 0.6, id]]
        .forEach(([rx, rz, w, d]) => add(new T.Mesh(new T.BoxGeometry(w, 0.35, d), rimM), rx, 0.17, rz, g));
      add(new T.Mesh(new T.BoxGeometry(iw, 0.1, id), mat('#2B8FC4')), 0, -0.2, 0, g);
      const waterTex = BF.makeTexture((gg, s) => {
        gg.fillStyle = '#4FB8E8'; gg.fillRect(0, 0, s, s);
        gg.strokeStyle = 'rgba(255,255,255,.55)'; gg.lineWidth = 4;
        for (let y = 16; y < s; y += 32) {
          gg.beginPath();
          for (let xx = 0; xx <= s; xx += 8) gg.lineTo(xx, y + Math.sin(xx / s * Math.PI * 4) * 5);
          gg.stroke();
        }
      });
      waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping;
      waterTex.repeat.set(2, 2);
      const water = new T.Mesh(new T.PlaneGeometry(iw, id), new T.MeshPhongMaterial({ color: '#ffffff', map: waterTex, transparent: true, opacity: 0.9, shininess: 90 }));
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.1;
      g.add(water);
      animated.push(t => { waterTex.offset.x = t * 0.05; waterTex.offset.y = t * 0.03; });
      block(x, z, p.w, p.d, 0.35, false);
    }
  });

  const spawns = def.spawns.map((s, i) => {
    const sx = s.x * hw, sz = s.z * hd;
    return { x: sx, z: sz, yaw: Math.atan2(-sx, -sz) };
  });
  return { def, size, hw, hd, obstacles, meshes, spawns, animated };
};

// 원(캐릭터)과 장애물이 겹치는지
BF.circleHits = function (obstacles, x, z, r) {
  for (const o of obstacles) {
    const cx = Math.max(o.minX, Math.min(x, o.maxX));
    const cz = Math.max(o.minZ, Math.min(z, o.maxZ));
    const dx = x - cx, dz = z - cz;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
};

// 두 점 사이를 높이 y에서 막는 장애물이 있는지 (물풍선 기준)
BF.lineBlocked = function (obstacles, ax, az, bx, bz, y) {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
  for (let i = 1; i < steps; i++) {
    const t = i / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    for (const o of obstacles) {
      if (o.blocksBalloon && y < o.h && x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ) return true;
    }
  }
  return false;
};
