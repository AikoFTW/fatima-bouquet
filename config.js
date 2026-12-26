'use strict';
// Everything personal lives in .env, with defaults here.
const { env } = process;
const COLORS = ['red', 'pink', 'white', 'peach'];
const text = (v, fallback, max) => (v === undefined ? fallback : String(v)).trim().slice(0, max);

module.exports = {
  port: Number(env.PORT) || 3334,
  host: env.HOST || '0.0.0.0',
  bouquet: {
    name: text(env.NAME, 'Fatna', 24) || 'Fatna',
    nameAlt: text(env.NAME_ALT, 'فاطنة', 24),
    from: text(env.FROM, 'Adam', 40),
    message: text(env.MESSAGE, 'My heart stayed in Morocco with you. Look closely, every petal is you.', 160),
    words: text(env.WORDS, 'حبيبتي,كنبغيك,توحشتك,قلبي معاك,my love,habibti,I miss you,Morocco,my heart stayed with you,until I see you again', 600)
      .split(',').map(w => w.trim().slice(0, 40)).filter(Boolean).slice(0, 20),
    color: COLORS.includes(env.COLOR) ? env.COLOR : 'red'
  },
  colors: COLORS
};
