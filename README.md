# Pelagic Observatory

[简体中文](./README.zh-CN.md)

Turn a miniature ocean in your hand. A fishing boat rides the swell, a navigation buoy rolls, and rain crosses the cutaway at an angle. Switch to the underwater view and descend to a seafloor about 160 metres below the surface.

![The fishing boat and sea cutaway during a thunderstorm](./assets/screenshot.png)

[Cloudflare demo](https://pelagic-weather-station.xiaosang.cc/) · [GitHub repository (publication pending)](https://github.com/holynova/pelagic-weather-station)

## Explore

Choose **自然** to visit seven natural scenes, from intertidal rock pools to rice terraces. Choose **奇幻** for the drifting isles, a bioluminescent mushroom grove, or a brass orrery. Choose **末日** for a sand-buried railway terminus, an icebound harbor, and an ash-covered forest beginning to regrow. Each of the thirteen dioramas has four animated states. Drag to orbit, pinch or scroll to zoom, and use the cards to change the weather, season or phase. The sound control enables a separate ambient mix for each scene.

<img src="./assets/qr.png" width="130" alt="Scan to open the observatory on a phone">

## Run locally

Use Node.js 22.12 or later and a browser with WebGL 2 support.

```sh
npm ci
npm run dev
```

## Deploy

From the project's main branch, with Wrangler authenticated for the configured Cloudflare account, run the following command. It builds the site and uploads the static files from `dist/` to the Worker.

```sh
npm run deploy
```
