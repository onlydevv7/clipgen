# CLIPFORGE
Run: `python3 -m http.server 8000` in this folder, open http://localhost:8000 (Chrome or Edge recommended). No API keys or build step. Internet is needed once to load JSZip.

- Analysis is a heuristic (picture change and loudness). It does not understand the scene; check each clip's scene type, which drives captions, image and sound.
- Export records in real time at 1080×1920. MP4 if the browser supports it, otherwise WebM. Keep the tab visible.
- Put a category word in an image filename (scared.png) to categorize it on upload, or pick it in the library. Upload images before analyzing for automatic placement.
- Projects are stored in this browser (IndexedDB).

Not included yet: split, image file replacement, React/TypeScript/FFmpeg.
