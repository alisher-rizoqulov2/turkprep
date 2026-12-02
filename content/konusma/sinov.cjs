const topics = [
  ['B2', 'Şehirde ulaşım', 'Şehrinizde toplu taşımayı iyileştirmek için bir öneri sunun. Önerinizin kime fayda sağlayacağını açıklayın ve uygulanırken karşılaşılabilecek bir soruna çözüm getirin.'],
  ['B2', 'Uzaktan eğitim', 'Uzaktan eğitimin bir avantajını ve bir zorluğunu somut örneklerle açıklayın. Yüz yüze eğitimin hangi durumda daha yararlı olacağını savunun.'],
  ['C1', 'Kamusal alanların geleceği', 'Bir belediye boş bir arsayı park, kültür merkezi veya otopark olarak değerlendirecek. Paydaşların önceliklerini karşılaştırın, bir seçenek önerin ve olası itirazlara yanıt verin.'],
];

module.exports = topics.map(([level, title, prompt]) => ({
  title: level + ' · ' + title,
  level,
  durationMin: 6,
  content: { passages: [], speaking: { prompt } },
}));