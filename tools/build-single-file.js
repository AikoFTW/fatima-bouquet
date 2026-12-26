'use strict';
// npm run build -> dist/bouquet.html: the whole page in one file you can send or open without a server.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const { bouquet, colors } = require('../config');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, 'public', f), 'utf8');

(async () => {
  let html = await ejs.renderFile(path.join(root, 'views/index.ejs'), {
    b: bouquet, colors, origin: '', json: v => JSON.stringify(v).replace(/</g, '\\u003c')
  });
  const css = read('css/style.css').replace(/url\((\/fonts\/[^)]+)\)/g, (_, f) =>
    `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'public', f)).toString('base64')})`);
  html = html
    .replace(/<meta property="og:image"[^>]*>\n?/, '')
    .replace('<link rel="stylesheet" href="/css/style.css">', () => `<style>\n${css}</style>`)
    .replace(/<script src="\/(js\/[^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f)}</script>`);
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/bouquet.html'), html);
  console.log(`dist/bouquet.html (${Math.round(html.length / 1024)} KB)`);
})();
