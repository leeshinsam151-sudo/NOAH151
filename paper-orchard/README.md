# 종이 과수원 — 팝업북 RPG

팝업북 종이공예 스타일의 3D 탐험 RPG (three.js r187, 오프라인 vendor 포함).

## 실행

```bash
cd paper-orchard && python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 을 연다.

## 조작

- 방향키: 이동
- 스페이스: 지팡이 휘두르기 (짐승 공격 / 가까운 나무·덤불 열매 따기)
- E: 모은 열매 먹기 (하트 1칸 회복)
- 마우스 드래그: 둘러보기
- R: 모든 짐승을 물리친 뒤 다시 시작

## 파일

- `scene.js`: 세계(지면, 과수, 오두막, 짐승)와 게임 로직
- `harness.js`, `lib/`: papercraft 스킬의 하니스와 종이 키트
- `vendor/`: three.js 0.187.0
