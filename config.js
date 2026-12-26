'use strict';
// Everything personal lives here. The short settings can also be set in .env.
const { env } = process;
const text = (v, fallback, max) => (v === undefined ? fallback : String(v)).trim().slice(0, max);

// One message per rose: she taps a rose and reads it.
const roses = [
  'أنت أجمل حاجة فحياتي',
  'ضحكتك كتنور نهاري',
  'توحشتك من أول دقيقة',
  'عينيك أحلى من النجوم',
  'كل نهار كنبغيك كتر',
  'صوتك كيهدن قلبي',
  'معاك كنحس براسي فداري',
  'أنت وردتي اللي ما كتذبالش',
  'البعد ما كينقصش من حبي ليك',
  'كنحسب الأيام باش نشوفك',
  'حنانك كيدفيني من بعيد',
  'أنت ملكة قلبي',
  'بلاصتك ديما فقلبي',
  'أنت أحلى هدية فحياتي',
  'أحلى أيامي هي اللي معاك',
  'شكرا حيت أنت مراتي'
];

module.exports = {
  port: Number(env.PORT) || 3334,
  host: env.HOST || '0.0.0.0',
  gift: {
    name: text(env.NAME, 'فاطنة', 24) || 'فاطنة',
    from: text(env.FROM, 'آدم', 40),
    message: text(env.MESSAGE, 'قلبي بقى معاك فالمغرب، وكل وردة هنا فيها حبي ليك.', 160),
    // Woven into the petals together with her name.
    words: text(env.WORDS, 'حبيبتي,كنبغيك,أحبك,روحي,قلبي,حياتي,عمري,نور عيني,قمري,وردتي,أميرتي,ملكتي,جميلتي,غزالتي,عسل,حنونة,زوينة,الغالية,ابتسامتك,ضحكتك الحلوة,أجمل عيون,أحلى زوجة,أنت سعادتي,توحشتك,قلبي معاك,معك دائما', 1200)
      .split(',').map(w => w.trim().slice(0, 40)).filter(Boolean).slice(0, 40),
    roses
  }
};
