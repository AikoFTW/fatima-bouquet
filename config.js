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
    from: text(env.FROM, 'آدم', 40),
    message: text(env.MESSAGE, 'قلبي بقى معاك فالمغرب. قربي وشوفي، كل وردة فيها حبي ليك.', 160),
    words: text(env.WORDS, 'حبيبتي,كنبغيك,أحبك,روحي,قلبي,حياتي,عمري,نور عيني,قمري,وردتي,أميرتي,ملكتي,جميلتي,غزالتي,عسل,حنونة,زوينة,الغالية,ابتسامتك,ضحكتك الحلوة,أجمل عيون,أحلى زوجة,أنت سعادتي,توحشتك,قلبي معاك,معك دائما', 1200)
      .split(',').map(w => w.trim().slice(0, 40)).filter(Boolean).slice(0, 40),
    color: COLORS.includes(env.COLOR) ? env.COLOR : 'red'
  },
  colors: COLORS
};
