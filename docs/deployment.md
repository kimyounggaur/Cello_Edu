# Deployment

Vercel project: `kimyounggaurs-projects/cello-edu`

GitHub repository: `kimyounggaur/Cello_Edu`

Production branch: `main`

Production URL: `https://cello-edu.vercel.app`

Vercel Git integration is enabled. Pushing commits to `main` triggers a production deployment, and pushes to non-production branches create preview deployments.

## Hand-shape assets

`public/hands/` (WebP, about 5.7MB) and `public/models/hands/cello-hands.glb` (1.7MB, all 84 fingerings and the playing poses in one file) are committed to the repository and are deployed with the site. The app downloads one image per note being viewed, and the 3D model once, when a 3D view (note sheet or scales tab) is first opened.

To serve the model from somewhere else (Vercel Blob, a CDN), upload `cello-hands.glb` and set the build-time environment variable `VITE_HANDS_GLB_BASE=https://example.com/cello-hands`. The model is then requested as `{base}/cello-hands.glb`. The service worker only caches same-origin requests, so the 3D view will not work offline from another origin. See `docs/hands-assets.md`.
