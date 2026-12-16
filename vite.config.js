import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;
const pages = ['index', '404', 'legal-notice', 'privacy-policy', 'restricted-persons', 'risks-disclosure-statement', 'terms-of-service'];

// Shared header and footer, injected where a page has <!-- @partial name -->
const partials = () => ({
  name: 'idle-partials',
  transformIndexHtml(html) {
    return html.replace(/<!-- @partial ([a-z-]+) -->/g, (_, name) =>
      readFileSync(resolve(root, `partials/${name}.html`), 'utf8'),
    );
  },
});

export default defineConfig({
  plugins: [partials()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(root, `${p}.html`)])),
    },
  },
});
