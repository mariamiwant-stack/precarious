# Troubleshooting

## WebGL is not available

Enable hardware acceleration in the browser and check that the GPU driver is
current. The game requires WebGL for Three.js.

## No sound

Browsers block audio until the first user gesture. Start the game with a click
or key press. Check the mixer and subtitles settings.

## Gamepad is not detected

- Connect the gamepad before opening the page.
- Press a button to wake it.
- Check the browser's gamepad permissions.

## Build fails

Run the type check separately:

```powershell
npm.cmd run test
```

Fix the reported TypeScript error and rebuild.

## Large chunk warning

The Three.js + Rapier bundle exceeds Vite's 500 kB warning threshold. This is
expected for a 3D game. Code-split levels if the initial payload becomes a
problem.

## Missing voice line

If a file in `public/audio/grandma` is absent, the game shows the subtitle and
uses the synthesized fallback.
