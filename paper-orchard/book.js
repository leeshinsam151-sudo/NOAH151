// Paper Orchard's story book: the page in the rest menu that tells the tale so far, for a reader who comes back after a
// week. Only what she has lived through is written; the chapters ahead stay blank.
const TOLD = {
  O: '과수원 할머니의 부탁을 들어 잼 열매를 모으고, 산에서 내려온 멧돼지와 늑대들을 쫓아냈다. 개울 건너 어부 할아버지도 도왔다.',
  A: '자두 숲 한쪽이 텅 빈 종이로 변했다. 종이를 갉는 좀벌레를 쫓고 꽃풀을 쑤어 발라 색을 되돌렸다.',
  B: '이웃을 모아 파이 잔치를 연 밤, 왕좀벌레가 덮쳤다. 벌레는 물리쳤지만 할머니는 색과 기억을 잃고 깊은 잠에 빠졌다.',
  C: '말하는 책갈피 제비 갈피를 만났다. 이 세상은 누군가 손으로 만든 팝업북이고, 색종이 열 장이 있으면 책을 기울 수 있다고 한다.',
  D: '거울 호수를 까맣게 물들인 먹물 문어를 달랬다. 먹물 단지를 할머니 곁에 두자, 할머니가 잠결에 “빈이야…” 하고 불렀다.',
  E: '숲을 오려 내던 녹슨 가위를 멈춰 세웠다. 가위는 색칠을 못 받고 사라진 한 아이 이야기를 하며 할머니 서랍의 열쇠를 주었다.',
  F: '일기장에서 할머니가 어릴 때 이 책을 만든 사람이라는 것을 알았다. 배나무 밑 양철통에는 친구 빈이에게 줄 크레용이 있었다.',
  G: '실과 바늘과 풀로 책장을 기웠다. 색종이 뒷면의 글자는 “나도 색칠해 줘 여기 있어”. 빈이가 부르고 있었다.',
  H: '책의 마지막 장, 아무것도 그려지지 않은 하얀 땅에 떨어졌다. 몽당연필 할아버지와 지워진 길을 다시 그렸다.',
  I: '무엇이든 지우던 지우개 거인이 거친 돌에 닳아 작은 강아지가 되었다. 빈이가 묻어 둔 편지도 찾았다.',
  J: '거울 문을 지키던 거꾸로 채집꾼과 겨루고, 색을 나눠 주어 친구가 되었다.',
  K: '드디어 빈이를 만났다. 하얀 얼룩은 빈이가 “나 여기 있어” 하고 벽을 두드린 자국이었다. 하지만 크레용은 이미 색이 바래 있었다.',
  L: '열 친구가 하얀 땅까지 달려와 색을 나눠 주었다. 폭풍 속에서 빈이에게 색을 칠해 주고, 이름을 불러 주었다.',
  M: '함께 돌아와 하얘진 과수원과 호수와 숲을 다시 칠했다. 할머니가 깨어나 오래 기다린 친구를 끌어안았다.',
  N: '눈 내리는 과수원에 책 속 친구들이 모두 모여, 그날 밤 못 먹은 파이를 함께 먹었다.',
};
export function bookPage({ saga, G, TALES, owned, played }) {
  const S = saga.S, CH = saga.CH, seq = saga.SEQ, now = saga.cur(), first = {}, last = {}, acts = {};
  seq.forEach((s, i) => { if (s.k === 'end') return; first[s.ch] ??= i; last[s.ch] = i; acts[s.ch] ??= s.act; });
  let act = 0, html = '';
  for (const c of Object.keys(first).sort((a, b) => first[a] - first[b])) {
    if (first[c] > S.i) continue;
    if (acts[c] !== act) { act = acts[c]; html += `<h3>${CH.acts[act]}</h3>`; }
    const over = S.i > last[c];
    html += `<div class="bk${over ? '' : ' now'}"><b>${CH.names[c]}</b><p>${over ? TOLD[c] : c === now.ch ? `지금 읽는 장 · ${saga.ledger().title}` : '아직 다 읽지 못한 장'}</p></div>`;
  }
  const papers = TALES.map((t) => { const has = S.seen.includes(t.id); return `<span class="pp${has ? '' : ' no'}" style="${has ? `background:${t.col}` : ''}" title="${has ? `${t.colName} · ${t.name}` : '아직 못 찾은 색종이'}">${has ? t.char : ''}</span>`; }).join('');
  const own = owned(), mins = Math.floor(played / 60);
  return `${html}<h3>색종이 ${S.seen.length}/10</h3><div class="pps">${papers}</div>${S.seen.length < 10 ? '<p class="tip">먼 곳의 친구를 한 사람 도울 때마다 한 장씩 생겨요.</p>' : ''}
    <h3>가진 물건</h3><p class="own">${own.length ? own.join(' · ') : '개암나무 지팡이 하나'}</p><p class="tip">함께한 시간 ${mins >= 60 ? `${Math.floor(mins / 60)}시간 ` : ''}${mins % 60}분 · 딴 열매 ${G.picked}개</p>`;
}
