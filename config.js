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
    // Each outer petal is written with one of these. There are 17; adding or removing one adds or removes a petal.
    petals: [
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
      'شكرا حيت أنت مراتي',
      'شكرا ليك على أحلى رحلة'
    ],
    // Inside the heart of the rose, after the last petal.
    last: 'شكرا ليك على أحلى رحلة.\nقلبي بقى معاك فالمغرب.',
    from: 'آدم'
  }
};
