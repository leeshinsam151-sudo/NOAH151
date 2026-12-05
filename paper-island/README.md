# 종이섬 표류기 (Paper Island Castaway)

A text-choice survival game set on a papercraft pop-up diorama, built with the
[papercraft](https://github.com/xikhar/papercraft) kit (three.js 0.187.0, vendored).

The journal sheet on the right (bottom on phones) tells the story and offers the
choices; the island behind it pops up, walks the castaway between places, and
changes light from morning to dusk to night.

## Run

Any static file server from this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/. ES modules need a server: opening the file directly will not load.

## Play

- Pick a choice with the mouse or the number keys.
- Four stats: health (체력), food (포만), water (수분), hope (희망). When health hits zero the game ends.
- Places: wreck beach, palm grove, spring, camp, east cliff. Explore the grove to find the spring and the cliff.
- Build a shelter, a fire, a signal pyre or a raft. Ships pass every few days: be ready with the pyre, a flag or your voice.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | page shell and import map |
| `journal.css` | the cardstock journal sheet |
| `scene.js` | the island diorama: ground print, pieces, builds, the castaway, light, camera, walking |
| `game.js` | the story, stats, actions, day and night, ship events and endings |
| `harness.js`, `lib/` | the papercraft kit (MIT) |
| `vendor/` | three.js 0.187.0 |
