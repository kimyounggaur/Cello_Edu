# Deployment

Vercel project: `kimyounggaurs-projects/cello-edu`

GitHub repository: `kimyounggaur/Cello_Edu`

Production branch: `main`

Production URL: `https://cello-edu.vercel.app`

Vercel Git integration is enabled. Pushing commits to `main` triggers a production deployment, and pushes to non-production branches create preview deployments.

## Hand-shape assets

`public/hands/` (WebP, about 5.7MB) and `public/models/hands/` (84 GLB files, about 92MB) are committed to the repository and are deployed with the site, so a deployment carries about 98MB of static files. The app only downloads the files for the note being viewed (one image, and one 1.1MB model when the 3D view is opened).

To serve the models from somewhere else (Vercel Blob, a CDN), upload `public/models/hands/*.glb` and set the build-time environment variable `VITE_HANDS_GLB_BASE=https://example.com/cello-hands`. Models are then requested as `{base}/{id}.glb`. The service worker only caches same-origin requests, so the 3D view will not work offline from another origin. See `docs/hands-assets.md`.
