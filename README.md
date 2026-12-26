# Touch Grass

Touch grass without going outside. An interactive 3D meadow in the browser: run your hand through the grass and it parts, flattens and slowly springs back. Switch between **Morning**, **Golden** hour and **Night** (fireflies, moon, glowing seeds).

<p align="center"><img src="docs/demo.gif" alt="Demo: moving a hand through the grass, then switching Golden, Night and Morning" width="400"></p>

Inspired by a short demo video of a "touch grass" website. This is an original implementation, built from scratch with [three.js](https://threejs.org) and custom GLSL shaders. No textures or models are used; everything is procedural.

## How it works

- **Grass**: ~260k instanced blades drawn in a single draw call. Wind, bending and lying-down all happen in the vertex shader.
- **Hand**: the pointer is ray-marched onto the hill and stamped into a decaying 384x384 "trail" texture. Blades read that texture to bend away and flatten, then recover over a few seconds. On a touchscreen each finger leaves its own path.
- **Sky**: a gradient dome with procedural clouds, sun, moon and stars.
- **Tree**: a heart-shaped canopy built from a few hundred flat-shaded blobs.
- **Time of day**: every colour and light is a preset that gets tweened. Pick one from the pill, or focus it and use the arrow keys, Home and End.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
npm test         # browser tests (needs Playwright with Chromium installed)
```

URL options: `?time=morning|golden|night` (other values fall back to golden), `?q=low` (fewer blades), `?blades=150000`, `?capture=1` (pause the loop and render frames by hand with `__grass.advance(dt)`, handy for recording).

## Hosting

The build uses relative paths, so `dist/` works on any static host. This repo includes a GitHub Actions workflow that publishes to GitHub Pages on every push to `main`: in the repo go to Settings > Pages and set the source to **GitHub Actions**.
