'use strict';
// Everything she reads is here. Change the words freely.
const { env } = process;

module.exports = {
  port: Number(env.PORT) || 3334,
  host: env.HOST || '0.0.0.0',
  gift: {
    name: 'فاطنة',
    // The middle of the rose, the stem and the leaves are written with these.
    words: ['حبيبتي', 'كنبغيك', 'أحبك', 'روحي', 'قلبي', 'حياتي', 'عمري', 'نور عيني', 'قمري', 'وردتي', 'أميرتي', 'ملكتي', 'جميلتي', 'غزالتي', 'حنونة', 'زوينة', 'الغالية', 'توحشتك'],
    // Each outer petal is written with one of these. There are 13; adding or removing one adds or removes a petal.
    petals: [
      'شكرا ليك على أحلى رحلة، عمري ما غادي ننساها',
      'كل نهار معاك فالمغرب كان أحلى من اللي قبلو',
      'ضحكتك كتنور نهاري',
      'أنت أجمل حاجة فحياتي',
      'توحشتك من أول دقيقة',
      'معاك كنحس براسي فداري',
      'صوتك كيهدن قلبي',
      'كل نهار كنبغيك كتر',
      'البعد ما كينقصش من حبي ليك',
      'حنانك كيدفيني من بعيد',
      'كنحسب الأيام باش نشوفك',
      'أنت ملكة قلبي',
      'بلاصتك ديما فقلبي'
    ],
    // Inside the heart of the rose, after the last petal.
    last: 'قلبي بقى معاك فالمغرب. شكرا على أحلى رحلة. كنبغيك يا فاطنة.',
    from: 'آدم'
  }
};
