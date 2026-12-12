// 맵 5종. 좌표와 크기는 2명 기준이고, 인원이 늘면 배율만큼 넓어진다 (높이는 그대로).
// block: 상자 (top이 윗면 높이, walkable이면 올라설 수 있음)
// ramp: 경사로/계단 (dir 쪽으로 h0 → h1 높아짐)
window.BF = window.BF || {};

BF.MAPS = {
  pool: {
    name: '수영장 공원',
    desc: '가운데 수영장과 양쪽 나무 데크. 수영장은 풍선만 넘어갑니다.',
    size: { w: 30, d: 20 },
    sky: '#A8DDF3', ground: '#8FCB7E',
    floor: ['#F7EFD9', '#EFE2C2', '#E3D2AA'],
    wall: '#5A7891', wallCap: '#7F9AB0',
    spawns: [{ x: -12, z: 0 }, { x: 12, z: 0 }],
    props: [
      { type: 'crate', x: -11, z: -3, s: 1.6 }, { type: 'crate', x: 11, z: 3, s: 1.6 },
      { type: 'crate', x: -4.5, z: 4.2, s: 1.4 }, { type: 'crate', x: 4.5, z: -4.2, s: 1.4 },
      { type: 'crate', x: -12.5, z: 5.5, s: 1.2 }, { type: 'crate', x: 12.5, z: -5.5, s: 1.2 },
      { type: 'tree', x: -6, z: -1.5 }, { type: 'tree', x: 6, z: 1.5 },
      { type: 'tree', x: 0, z: -4.2 }, { type: 'tree', x: 0, z: 4.2 },
      { type: 'pool', x: 0, z: 0, w: 5.6, d: 5.6 },
      { type: 'crate', x: -8, z: -4, s: 1.8 },
      { type: 'crate', x: -8, z: 4, s: 1.8 },
      { type: 'crate', x: 8, z: -4, s: 1.8 },
      { type: 'crate', x: 8, z: 4, s: 1.8 },
      { type: 'crate', x: -3.6, z: 0, s: 1.2 },
      { type: 'crate', x: 3.6, z: 0, s: 1.2 },
      // 나무 데크 (높이 1.4) + 양쪽 경사로
      { type: 'block', x: 0, z: -7.4, w: 7, d: 2.6, top: 1.4, color: '#C9965E', trim: '#A8743E' },
      { type: 'ramp', x: -4.75, z: -7.4, w: 2.5, d: 2.6, dir: '+x', h1: 1.4, style: 'stairs', color: '#C9965E', color2: '#B9864E' },
      { type: 'ramp', x: 4.75, z: -7.4, w: 2.5, d: 2.6, dir: '-x', h1: 1.4, style: 'stairs', color: '#C9965E', color2: '#B9864E' },
      { type: 'block', x: 0, z: 7.4, w: 7, d: 2.6, top: 1.4, color: '#C9965E', trim: '#A8743E' },
      { type: 'ramp', x: -4.75, z: 7.4, w: 2.5, d: 2.6, dir: '+x', h1: 1.4, style: 'stairs', color: '#C9965E', color2: '#B9864E' },
      { type: 'ramp', x: 4.75, z: 7.4, w: 2.5, d: 2.6, dir: '-x', h1: 1.4, style: 'stairs', color: '#C9965E', color2: '#B9864E' },
      { type: 'tree', x: -13.5, z: -8.5 }, { type: 'tree', x: 13.5, z: -8.5 },
      { type: 'tree', x: -13.5, z: 8.5 }, { type: 'tree', x: 13.5, z: 8.5 }
    ]
  },

  city: {
    name: '도심 옥상',
    desc: '2층 건물 옥상에 올라가 아래 거리를 저격할 수 있는 도심.',
    size: { w: 36, d: 24 },
    sky: '#9FCBEA', ground: '#7E8B96',
    floor: ['#9AA3AD', '#939CA6', '#858F99'],
    wall: '#55606B', wallCap: '#6E7A86',
    spawns: [{ x: -16, z: 0.5 }, { x: 16, z: -0.5 }],
    props: [
      { type: 'block', x: 0.5, z: -9.5, w: 3, d: 0.7, top: 0.6, color: '#8A6A4A', walkable: true },
      { type: 'block', x: -0.5, z: 9.5, w: 3, d: 0.7, top: 0.6, color: '#8A6A4A', walkable: true },
      { type: 'car', x: -12, z: 1.6, color: '#F2F2F2' }, { type: 'car', x: 12, z: -1.6, color: '#333B44' },
      { type: 'tree', x: -3, z: -8.5 }, { type: 'tree', x: 3, z: 8.5 },
      { type: 'block', x: 3.5, z: -9.5, w: 0.8, d: 0.8, top: 1.0, color: '#4C6A55', walkable: false },
      { type: 'block', x: -3.5, z: 9.5, w: 0.8, d: 0.8, top: 1.0, color: '#4C6A55', walkable: false },
      // 횡단보도와 차선
      ...[-2.4, -1.2, 0, 1.2, 2.4].map(z => ({ type: 'stripe', x: -3, z, w: 2.4, d: 0.6, color: '#F4F4F4' })),
      ...[-2.4, -1.2, 0, 1.2, 2.4].map(z => ({ type: 'stripe', x: 3, z, w: 2.4, d: 0.6, color: '#F4F4F4' })),
      ...[-15, -11, -7, 7, 11, 15].map(x => ({ type: 'stripe', x, z: 0, w: 2, d: 0.25, color: '#F2C94C' })),
      // 북서쪽 2층 건물 (옥상 3.2) + 바깥 계단 + 난간
      { type: 'block', x: -12, z: -6.5, w: 12, d: 7, top: 3.2, color: '#E2A46B', trim: '#B9793F', windows: true },
      { type: 'ramp', x: -11, z: -2.2, w: 8, d: 1.6, dir: '-x', h1: 3.2, style: 'stairs', color: '#B8BEC5', color2: '#A7AEB6' },
      { type: 'block', x: -16.5, z: -2.2, w: 3, d: 1.6, top: 3.2, color: '#B8BEC5' },
      { type: 'block', x: -9.5, z: -3.15, w: 7, d: 0.3, base: 3.2, top: 4.0, color: '#B9793F', walkable: false },
      { type: 'block', x: -6.15, z: -6.5, w: 0.3, d: 7, base: 3.2, top: 4.0, color: '#B9793F', walkable: false },
      // 남동쪽 2층 건물
      { type: 'block', x: 12, z: 6.5, w: 12, d: 7, top: 3.2, color: '#8FB3D9', trim: '#5F86B0', windows: true },
      { type: 'ramp', x: 11, z: 2.2, w: 8, d: 1.6, dir: '+x', h1: 3.2, style: 'stairs', color: '#B8BEC5', color2: '#A7AEB6' },
      { type: 'block', x: 16.5, z: 2.2, w: 3, d: 1.6, top: 3.2, color: '#B8BEC5' },
      { type: 'block', x: 9.5, z: 3.15, w: 7, d: 0.3, base: 3.2, top: 4.0, color: '#5F86B0', walkable: false },
      { type: 'block', x: 6.15, z: 6.5, w: 0.3, d: 7, base: 3.2, top: 4.0, color: '#5F86B0', walkable: false },
      // 1층 가게 (지붕 1.6)
      { type: 'block', x: 11, z: -7, w: 8, d: 5, top: 1.6, color: '#F2D27A', trim: '#C9A646', windows: true },
      { type: 'ramp', x: 6, z: -7, w: 2, d: 2.4, dir: '+x', h1: 1.6, style: 'stairs', color: '#B8BEC5', color2: '#A7AEB6' },
      { type: 'block', x: -11, z: 7, w: 8, d: 5, top: 1.6, color: '#9ED6B0', trim: '#6BAF83', windows: true },
      { type: 'ramp', x: -6, z: 7, w: 2, d: 2.4, dir: '-x', h1: 1.6, style: 'stairs', color: '#B8BEC5', color2: '#A7AEB6' },
      // 거리의 차와 쓰레기통
      { type: 'car', x: 0, z: -5, color: '#D9534F' },
      { type: 'car', x: 0, z: 5.5, color: '#3A7BD5' },
      { type: 'car', x: -6, z: 2.5, color: '#F2C94C', axis: 'z' },
      { type: 'car', x: 6, z: -2.5, color: '#4CAF7A', axis: 'z' },
      { type: 'block', x: 2.5, z: 9.5, w: 0.8, d: 0.8, top: 1.0, color: '#4C6A55', walkable: false },
      { type: 'block', x: -2.5, z: -9.5, w: 0.8, d: 0.8, top: 1.0, color: '#4C6A55', walkable: false }
    ]
  },

  beach: {
    name: '여름 해변',
    desc: '모래 언덕과 높은 구조 요원 망루. 망루에서 해변 전체가 보입니다.',
    size: { w: 30, d: 20 },
    sky: '#9EDBF7', ground: '#4FB8E8',
    floor: ['#F3DFA8', '#EFD79A', '#E6CC8A'],
    wall: '#C98B4B', wallCap: '#E0A868',
    spawns: [{ x: -12, z: 0 }, { x: 12, z: 0 }],
    props: [
      { type: 'block', x: -12, z: -2.5, w: 1.6, d: 1.6, top: 1.2, color: '#D9BB79', walkable: true },
      { type: 'block', x: 12, z: 2.5, w: 1.6, d: 1.6, top: 1.2, color: '#D9BB79', walkable: true },
      { type: 'block', x: -5.5, z: -1, w: 0.4, d: 1.6, top: 1.9, color: '#F2C94C', walkable: false },
      { type: 'block', x: 5.5, z: 1, w: 0.4, d: 1.6, top: 1.9, color: '#4CAF7A', walkable: false },
      { type: 'crate', x: -9, z: 7.5, s: 1.3 }, { type: 'crate', x: 9, z: -7.5, s: 1.3 },
      { type: 'umbrella', x: -6, z: -8, color: '#4CAF7A' }, { type: 'umbrella', x: 6, z: 8, color: '#F2994A' },
      // 구조 요원 망루 (2.8) + 경사 계단 + 난간
      { type: 'block', x: 0, z: -1, w: 3, d: 3, top: 2.8, color: '#F4F4F4', trim: '#E05A47' },
      { type: 'ramp', x: 0, z: 2.6, w: 1.6, d: 4.2, dir: '-z', h1: 2.8, style: 'stairs', color: '#E05A47', color2: '#F4F4F4' },
      { type: 'block', x: 0, z: -2.35, w: 3, d: 0.3, base: 2.8, top: 3.4, color: '#E05A47', walkable: false },
      { type: 'block', x: -1.35, z: -1, w: 0.3, d: 3, base: 2.8, top: 3.4, color: '#E05A47', walkable: false },
      { type: 'block', x: 1.35, z: -1, w: 0.3, d: 3, base: 2.8, top: 3.4, color: '#E05A47', walkable: false },
      // 모래 언덕 두 개 (가운데 평평 + 양쪽 비탈)
      { type: 'block', x: -6.5, z: 5, w: 3, d: 3.5, top: 1.1, color: '#E6CC8A' },
      { type: 'ramp', x: -9.5, z: 5, w: 3, d: 3.5, dir: '+x', h1: 1.1, color: '#E6CC8A' },
      { type: 'ramp', x: -3.5, z: 5, w: 3, d: 3.5, dir: '-x', h1: 1.1, color: '#E6CC8A' },
      { type: 'block', x: 6.5, z: -5, w: 3, d: 3.5, top: 1.1, color: '#E6CC8A' },
      { type: 'ramp', x: 9.5, z: -5, w: 3, d: 3.5, dir: '-x', h1: 1.1, color: '#E6CC8A' },
      { type: 'ramp', x: 3.5, z: -5, w: 3, d: 3.5, dir: '+x', h1: 1.1, color: '#E6CC8A' },
      // 모래성, 서핑보드
      { type: 'block', x: -8, z: -5, w: 2, d: 2, top: 1.4, color: '#D9BB79', trim: '#C4A464', walkable: false },
      { type: 'block', x: 8, z: 5, w: 2, d: 2, top: 1.4, color: '#D9BB79', trim: '#C4A464', walkable: false },
      { type: 'block', x: -3, z: -6.5, w: 0.4, d: 1.6, top: 1.9, color: '#4FB8E8', walkable: false },
      { type: 'block', x: 3, z: 6.5, w: 0.4, d: 1.6, top: 1.9, color: '#F2994A', walkable: false },
      { type: 'umbrella', x: -12, z: -7, color: '#E05A47' },
      { type: 'umbrella', x: 12, z: 7, color: '#2F6FDB' },
      { type: 'umbrella', x: 4, z: 1.5, color: '#F2C94C' },
      { type: 'tree', x: -13.5, z: 8.5, color: '#4FA35A' }, { type: 'tree', x: 13.5, z: -8.5, color: '#4FA35A' }
    ]
  },

  snow: {
    name: '눈꽃 마을',
    desc: '가운데 눈 언덕을 차지하면 유리. 눈사람과 이글루 뒤에 숨으세요.',
    size: { w: 30, d: 20 },
    sky: '#CFE6F5', ground: '#E8F0F6',
    floor: ['#F4F8FB', '#EAF2F8', '#D9E6F0'],
    wall: '#8DA9C4', wallCap: '#B7CCE0',
    spawns: [{ x: -12, z: 0 }, { x: 12, z: 0 }],
    props: [
      { type: 'snowman', x: -2, z: -7.5 }, { type: 'snowman', x: 2, z: 7.5 },
      { type: 'snowman', x: -12, z: -2.5 }, { type: 'snowman', x: 12, z: 2.5 },
      { type: 'block', x: -7, z: 2.5, w: 1.4, d: 1.4, top: 1.4, color: '#A9D8F0', walkable: true },
      { type: 'block', x: 7, z: -2.5, w: 1.4, d: 1.4, top: 1.4, color: '#A9D8F0', walkable: true },
      { type: 'pine', x: -4.5, z: 8 }, { type: 'pine', x: 4.5, z: -8 },
      // 가운데 눈 언덕 (1.8) + 네 방향 비탈
      { type: 'block', x: 0, z: 0, w: 4, d: 4, top: 1.8, color: '#E3EEF6', trim: '#C9DCEA' },
      { type: 'ramp', x: -3.75, z: 0, w: 3.5, d: 4, dir: '+x', h1: 1.8, color: '#D3E4F0' },
      { type: 'ramp', x: 3.75, z: 0, w: 3.5, d: 4, dir: '-x', h1: 1.8, color: '#D3E4F0' },
      { type: 'ramp', x: 0, z: -3.5, w: 4, d: 3, dir: '+z', h1: 1.8, color: '#C6DBEA' },
      { type: 'ramp', x: 0, z: 3.5, w: 4, d: 3, dir: '-z', h1: 1.8, color: '#C6DBEA' },
      { type: 'igloo', x: -9, z: -5.5 }, { type: 'igloo', x: 9, z: 5.5 },
      { type: 'snowman', x: -5, z: -6.5 }, { type: 'snowman', x: 5, z: 6.5 },
      { type: 'snowman', x: -8, z: 4.5 }, { type: 'snowman', x: 8, z: -4.5 },
      { type: 'block', x: -11, z: 6.5, w: 1.4, d: 1.4, top: 1.4, color: '#A9D8F0', walkable: true },
      { type: 'block', x: 11, z: -6.5, w: 1.4, d: 1.4, top: 1.4, color: '#A9D8F0', walkable: true },
      { type: 'pine', x: -13.5, z: -8.5 }, { type: 'pine', x: 13.5, z: 8.5 },
      { type: 'pine', x: -13.5, z: 8.5 }, { type: 'pine', x: 13.5, z: -8.5 }
    ]
  },

  site: {
    name: '공사장',
    desc: '컨테이너 위로 올라가는 경사로가 많은 공사장. 위아래 싸움이 치열합니다.',
    size: { w: 30, d: 20 },
    sky: '#B5D6EC', ground: '#B9CC8F',
    floor: ['#D9C3A0', '#D2BA94', '#C4AA80'],
    wall: '#E0B13A', wallCap: '#3B3B3B',
    spawns: [{ x: -13, z: 0 }, { x: 13, z: 0 }],
    props: [
      { type: 'crate', x: -9, z: 1.5, s: 1.4 }, { type: 'crate', x: 9, z: -1.5, s: 1.4 },
      { type: 'crate', x: 3.5, z: 2, s: 1.2 }, { type: 'crate', x: -3.5, z: -2, s: 1.2 },
      { type: 'block', x: -12, z: -8, w: 2.6, d: 1.2, top: 1.0, color: '#8C99A6', walkable: false },
      { type: 'block', x: 12, z: 8, w: 2.6, d: 1.2, top: 1.0, color: '#8C99A6', walkable: false },
      // 컨테이너 (높이 2.6) + 비계 경사로
      { type: 'block', x: -6, z: -5, w: 6, d: 2.4, top: 2.6, color: '#D9534F', trim: '#A83A37' },
      { type: 'ramp', x: -11, z: -5, w: 4, d: 2.4, dir: '+x', h1: 2.6, color: '#9AA0A6' },
      { type: 'block', x: 6, z: 5, w: 6, d: 2.4, top: 2.6, color: '#3A7BD5', trim: '#2A5BA0' },
      { type: 'ramp', x: 11, z: 5, w: 4, d: 2.4, dir: '-x', h1: 2.6, color: '#9AA0A6' },
      // 가운데 컨테이너와 그 위 2단 컨테이너 (5.2)
      { type: 'block', x: 0, z: 0.5, w: 2.4, d: 6, top: 2.6, color: '#4CAF7A', trim: '#357F58' },
      { type: 'ramp', x: 0, z: -4.5, w: 2.4, d: 4, dir: '+z', h1: 2.6, color: '#9AA0A6' },
      { type: 'block', x: 0, z: 2.3, w: 2.4, d: 2.4, base: 2.6, top: 4.2, color: '#F2C94C', trim: '#C9A646' },
      { type: 'ramp', x: 0, z: -0.25, w: 2.4, d: 2.7, dir: '+z', h0: 2.6, h1: 4.2, color: '#7D848B' },
      // 파이프 더미와 자재
      { type: 'block', x: -6, z: 4, w: 3, d: 1.2, top: 1.0, color: '#8C99A6', walkable: false },
      { type: 'block', x: 6, z: -4, w: 3, d: 1.2, top: 1.0, color: '#8C99A6', walkable: false },
      { type: 'crate', x: -3.2, z: 7.5, s: 1.4 }, { type: 'crate', x: 3.2, z: -7.5, s: 1.4 },
      { type: 'crate', x: 10, z: -6.5, s: 1.6 }, { type: 'crate', x: -10, z: 6.5, s: 1.6 }
    ]
  }
};

BF.MAP_ORDER = ['pool', 'city', 'beach', 'snow', 'site'];
