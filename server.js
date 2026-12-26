'use strict';
require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { port, host, gift } = require('./config');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

// upgrade-insecure-requests is off so the page also works over plain http on your own network.
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
app.use(compression());
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));

app.use('/vendor', express.static(path.join(path.dirname(require.resolve('gsap/package.json')), 'dist'), { maxAge: '1d' }));

// Safe to drop inside a <script> tag.
app.locals.json = v => JSON.stringify(v).replace(/</g, '\\u003c');

app.get('/', (req, res) => {
  res.render('index', { g: gift, origin: `${req.protocol}://${req.get('host')}` });
});
app.get('/health', (req, res) => res.json({ ok: true }));

app.use((req, res) => res.status(404).render('404', { g: gift }));
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).send('Something went wrong.');
});

if (require.main === module) {
  app.listen(port, host, () => console.log(`Gift for ${gift.name}: http://localhost:${port}`));
}
module.exports = app;
