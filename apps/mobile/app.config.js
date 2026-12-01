// app.json ustiga qo'shiladigan sozlama.
// Android oddiy yig'ilgan ilovada http (shifrlanmagan) so'rovlarni to'sadi. Mahalliy tarmoqdagi
// serverga ulanadigan SINOV APK'si uchungina ruxsat beramiz. Production yig'ishda APP_ALLOW_HTTP
// berilmaydi, u yerda server HTTPS bo'lishi shart.
module.exports = ({ config }) => {
  // Ishchi APK faqat haqiqiy HTTPS manzil bilan yig'iladi
  if (process.env.EAS_BUILD_PROFILE === 'release') {
    const url = process.env.EXPO_PUBLIC_API_URL ?? '';
    if (!url.startsWith('https://') || url.includes('DOMEN')) {
      throw new Error("eas.json > release > EXPO_PUBLIC_API_URL ga serverning HTTPS manzilini yozing");
    }
  }
  return {
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ...(process.env.APP_ALLOW_HTTP === '1'
      ? [['expo-build-properties', { android: { usesCleartextTraffic: true } }]]
      : []),
  ],
  };
};
