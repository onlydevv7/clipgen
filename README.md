# Clip Generator (first version)

A single static page. No build step, API key or server processing.

## Run
Run `npx serve .` in this folder and open the address it shows in current Chrome or Edge.
The video library (Mediabunny) loads from jsDelivr, so loading the page needs internet.

## Deploy
Push `index.html` and `README.md` to GitHub, then import the repo in Vercel (framework: Other, no build command).

## Limits
- MP4 export needs H.264 and AAC encoding in the browser.
- MKV may analyse but not preview.
- Each export is built in memory; the source is read in chunks.
- After a reload, choose the same file again to restore its clips.
- Detection uses loudness and motion only. It does not understand the game.

## Not built yet
React/TypeScript structure, Web Workers, multitrack timeline, split, image/meme overlays, SFX and music,
effects, presets, keyframes, speed/reverse, custom fonts, other aspect ratios, ZIP, project management.
