# Architecture

## Stack

| Layer | Technology |
|-------|------------|
| Build | Vite 8 |
| Language | TypeScript |
| 3D | Three.js |
| Physics | Rapier 3D WASM |
| Audio | Web Audio / HTML Audio |
| Input | Keyboard, Gamepad API |

## Modules

| Module | Responsibility |
|--------|----------------|
| `src/game.ts` | Rapier scene, sofa, characters, destructibles |
| `src/input.ts` | Keyboard and gamepad input |
| `src/audio.ts` | Music, voice lines and ducking |
| `src/comedy.ts` | Contextual Comedy Director |
| `src/replay.ts` | Ring buffer for automatic replays |
| `src/settings.ts` | Versioned settings |
| `src/main.ts` | UI and application lifecycle |

## Loop

```text
input
  │
  ▼
fixed timestep 60 Hz
  │
  ├─► Rapier physics
  ├─► comedy events
  ├─► audio mixer
  └─► renderer
```

The physics step is fixed; rendering is decoupled. Replays are stored in a ring
buffer and can be played back without leaving the page.

## Assets

- `public/audio/music/` — level music.
- `public/audio/grandma/` — optional voice lines; synthesized fallback is used
  when a file is missing.

## Build

`npm run build` runs `tsc --noEmit` and `vite build`, producing `dist/`.
