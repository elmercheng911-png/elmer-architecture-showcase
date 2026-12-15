# Elmer Cheng — Architectural Concept Films (static site)
Plain HTML/CSS/JS, no build step. Upload everything except `notes/` and `shots/` to any static host
(GitHub Pages, Cloudflare Pages, Netlify, Vercel static). Entry: index.html.
- js/data.js — all names/descriptions (zh-TW + English), edit here.
- tower/ — walkable first-person Three.js scene (Tower Afterlight v3, static build, ~37MB).
- media/ — 20 web MP4s (H.264/AAC, faststart), 6s muted teasers, poster JPGs.
- boards/ — 30 container design images (full 1800px + 640px thumbs).
- Video views and site visits use abacus.jasoncameron.dev with the `elmer-architecture-showcase` namespace.
Largest file: media/concrete-glass-tower.mp4 (~53MB), under GitHub's 100MB per-file limit.
Local preview: python3 -m http.server 8765 (then http://127.0.0.1:8765/).
