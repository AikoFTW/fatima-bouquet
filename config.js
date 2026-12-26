'use strict';
// Everything personal lives in .env, with defaults here.
const { env } = process;
const COLORS = ['red', 'pink', 'white', 'peach'];
const text = (v, fallback, max) => (v === undefined ? fallback : String(v)).trim().slice(0, max);

module.exports = {
  port: Number(env.PORT) || 3334,
  host: env.HOST || '0.0.0.0',
  bouquet: {
    name: text(env.NAME, 'Fatima', 24) || 'Fatima',
    nameAlt: text(env.NAME_ALT, 'فاطمة', 24),
    from: text(env.FROM, 'Adam', 40),
    message: text(env.MESSAGE, 'Look closely. Every petal is you.', 160),
    words: text(env.WORDS, 'حبيبتي,كنبغيك,my love,habibti,forever', 400)
      .split(',').map(w => w.trim().slice(0, 24)).filter(Boolean).slice(0, 20),
    color: COLORS.includes(env.COLOR) ? env.COLOR : 'red'
  },
  colors: COLORS
};
