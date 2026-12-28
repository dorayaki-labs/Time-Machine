import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { packArchive } from './scripts/pack-archive.mjs';
import { HOME, embedTags } from './worker/embeds.js';

// Rewrites %BASE_URL% in index.html so font/icon references follow the
// configured base path on both hosting targets.
function baseUrlPlugin(basePath) {
  return {
    name: 'tm-base-url',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replaceAll('%BASE_URL%', basePath),
    },
  };
}

// The home page's link preview, and the tab title until the app starts. The
// other pages get theirs from worker/index.js.
const embedPlugin = {
  name: 'tm-embed',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace('<!-- embed -->', () => `<!-- embed -->\n    ${embedTags(HOME, new URL('https://timemachine.website/')).replace(/<title>.*?<\/title>/, '<title>Time Machine</title>')}`),
  },
};

// The folder for everything the build names after its content. Not "assets": for a
// short while the live site told browsers to keep whatever came from there for a
// year, and during an update that could be the wrong answer.
const FILES = 'static';

// The archive in two parts (see lib/catalog.js): the cards in the page itself,
// the details as one file with a name that changes with its content.
function archivePlugin(basePath) {
  let pack;
  let name;
  return {
    name: 'tm-archive',
    apply: 'build',
    buildStart() {
      pack = packArchive(fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, ''));
      pack.source = JSON.stringify(pack.files);
      name = `${FILES}/archive-${createHash('sha256').update(pack.source).digest('hex').slice(0, 10)}.json`;
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: name, source: pack.source }); },
    transformIndexHtml: {
      order: 'post',
      handler: () => [{
        tag: 'script', attrs: { type: 'application/json', id: 'tm-archive' }, injectTo: 'body',
        children: JSON.stringify({ commit: pack.commit, file: `${basePath}${name}`, cards: pack.cards }).replaceAll('<', '\\u003c'),
      }],
    },
  };
}

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

// GitHub Pages serves project sites under /<repo>/, the build must know that
// prefix or every asset URL lands at the domain root. Cloudflare Pages (and
// any other root-domain host) must instead build with base "/". Resolution
// order: an explicit VITE_BASE_PATH (set by the build scripts and CI) →
// Cloudflare Pages builds always serve at the domain root, and CF_PAGES is
// set in every Pages build, so a plain `npm run build` is safe there too →
// .env.production (the GitHub Pages default) → "/" for dev.
export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '');
  const basePath = process.env.VITE_BASE_PATH
    || (process.env.CF_PAGES ? '/' : undefined)
    || fileEnv.VITE_BASE_PATH
    || '/';
  return {
    base: basePath,
    plugins: [react(), baseUrlPlugin(basePath), embedPlugin, archivePlugin(basePath)],

    resolve: {
      alias: {
        '@': r('./src'),
      },
    },
    build: { assetsDir: FILES,
      chunkSizeWarningLimit: 900,
    },
  };
});
