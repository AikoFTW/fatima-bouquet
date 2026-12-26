'use strict';
// npm run build -> dist/rose.html: the whole page in one file you can send or open without a server.
const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const { gift } = require('../config');
const root = path.join(__dirname, '..');
const file = u => u.startsWith('/vendor/') ? require.resolve('gsap/dist/' + u.slice(8)) : path.join(root, 'public', u);

(async () => {
  let html = await ejs.renderFile(path.join(root, 'views/index.ejs'), { g: gift, origin: '', asset: u => u, json: v => JSON.stringify(v).replace(/</g, '\\u003c') });
  html = html.replace(/<meta property="og:image"[^>]*>\n?/, '')
    .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, u) => `<style>\n${fs.readFileSync(file(u), 'utf8').replace(/url\((\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(file(f)).toString('base64')})`)}</style>`)
    .replace(/<script src="([^"]+)"><\/script>/g, (_, u) => `<script>\n${fs.readFileSync(file(u), 'utf8')}</script>`);
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/rose.html'), html);
  console.log(`dist/rose.html (${Math.round(html.length / 1024)} KB)`);
})();
