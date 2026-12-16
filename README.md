# idle.finance

Legacy website for Idle Finance: the project's history, links to the legacy app and docs,
and a guide to recover funds directly from the contracts. Idle is now [Pareto](https://pareto.credit/).

Static site built with Vite. No framework.

```bash
npm install
npm run dev        # local server
npm run build      # output in dist/
npm run deploy     # publish dist/ to the gh-pages branch (CNAME idle.finance is in public/)
```

- `index.html` home page (hero, story timeline, fund recovery, audits)
- `*.html` legal pages and 404, carried over from the previous site
- `partials/` shared head, header and footer, injected at build time (see `vite.config.js`)
- `src/style.css`, `src/main.js` styles and the timeline scroll behaviour
- `public/` logos, fonts, favicons, og image
