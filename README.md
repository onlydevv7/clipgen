# ClipForge
Turns Roblox gameplay recordings into 1080x1920 Reels, in the browser. Media never leaves your computer.

## Run
Open `index.html` in current Chrome or Edge (internet needed for the React, Tailwind and Babel CDNs).

## Publish with GitHub Pages
Upload `index.html` and `README.md` to a repository, then Settings > Pages > Deploy from a branch > main / root.

## Limits
- Export uses the browser's MediaRecorder (not FFmpeg.wasm), runs in real time, and needs MP4 recording support.
- Frame rate is a target; slow computers may drop frames.
- Moment detection uses motion and loudness, not AI. Files over 300 MB are ranked by motion only.
- Subtitles are typed by hand (no speech recognition).
- Projects are saved in local storage; re-add media files after reloading.
- MOV/MKV playback depends on the codec your browser supports.
