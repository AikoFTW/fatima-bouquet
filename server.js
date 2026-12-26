'use strict';
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { port, host, gift } = require('./config');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
app.use(compression());

const folders = { '/vendor/': path.join(path.dirname(require.resolve('gsap/package.json')), 'dist'), '/': path.join(__dirname, 'public') };
// Every file address carries a fingerprint of its content, so a phone can never mix an old file with a new page.
const prints = new Map();
function asset(url) {
  if (!prints.has(url)) {
    const base = url.startsWith('/vendor/') ? '/vendor/' : '/';
    prints.set(url, crypto.createHash('md5').update(fs.readFileSync(path.join(folders[base], url.slice(base.length)))).digest('hex').slice(0, 10));
  }
  return `${url}?v=${prints.get(url)}`;
}
const cache = { cacheControl: false, setHeaders: res => res.setHeader('Cache-Control', res.req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache') };
app.use('/vendor', express.static(folders['/vendor/'], cache));
app.use(express.static(folders['/'], cache));

app.locals.asset = asset;
app.locals.json = v => JSON.stringify(v).replace(/</g, '\\u003c');   // safe inside a <script> tag

app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.render('index', { g: gift, origin: `${req.protocol}://${req.get('host')}` });
});
app.get('/health', (req, res) => res.json({ ok: true }));
app.use((req, res) => res.status(404).render('404'));
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).send('Something went wrong.');
});

if (require.main === module) app.listen(port, host, () => console.log(`Rose for ${gift.name}: http://localhost:${port}`));
module.exports = app;
