// Format: q: [savol, [TO'G'RI javob, noto'g'ri, noto'g'ri, ...], o'zbekcha izoh]
// Variantlar tartibini import skripti aralashtiradi. Matnlar o'ylab topilgan, o'qituvchi tekshiruvi kerak.
module.exports = {
  level: 'A1',
  durationMin: 10,
  tests: [
    {
      title: 'Ali ve ailesi',
      text: `Merhaba! Benim adım Ali. On yaşındayım. Ailem küçük. Annem, babam, kız kardeşim ve ben varız.

Babam doktor. Annem öğretmen. Kız kardeşimin adı Ayşe. O altı yaşında. Evimizde bir de kedi var. Kedimizin adı Pamuk. Pamuk beyaz bir kedi. Akşamları hep birlikte yemek yiyoruz.`,
      q: [
        ['Ali kaç yaşında?', ['On', 'Altı', 'Sekiz'], "Matnda: «On yaşındayım»."],
        ["Ali'nin annesi ne iş yapıyor?", ['Öğretmen', 'Doktor', 'Aşçı'], "Onasi o'qituvchi, otasi esa shifokor."],
        ["Ayşe kimdir?", ["Ali'nin kız kardeşi", "Ali'nin annesi", "Ali'nin arkadaşı"], "«Kız kardeşimin adı Ayşe»."],
        ['Kedinin rengi ne?', ['Beyaz', 'Siyah', 'Sarı'], "«Pamuk beyaz bir kedi»."],
        ['Aile ne zaman birlikte yemek yiyor?', ['Akşamları', 'Sabahları', 'Öğlenleri'], "«Akşamları hep birlikte yemek yiyoruz»."],
      ],
    },
    {
      title: 'Benim odam',
      text: `Benim odam küçük ama çok güzel. Odamda bir yatak, bir masa ve iki sandalye var. Masanın üstünde bilgisayarım ve kitaplarım duruyor.

Pencere büyük. Pencereden bahçeyi görüyorum. Bahçede ağaçlar var. Duvarlar mavi. En çok mavi rengi seviyorum. Dolabım yatağın yanında. Odamda televizyon yok.`,
      q: [
        ['Oda nasıl?', ['Küçük ve güzel', 'Büyük ve eski', 'Küçük ve karanlık'], "«Küçük ama çok güzel»."],
        ['Odada kaç sandalye var?', ['İki', 'Bir', 'Üç'], "«İki sandalye var»."],
        ['Kitaplar nerede?', ['Masanın üstünde', 'Dolabın içinde', 'Yatağın altında'], "Kitoblar stol ustida."],
        ['Pencereden ne görünüyor?', ['Bahçe', 'Deniz', 'Okul'], "«Pencereden bahçeyi görüyorum»."],
        ['Odada hangisi yok?', ['Televizyon', 'Bilgisayar', 'Dolap'], "«Odamda televizyon yok»."],
      ],
    },
    {
      title: 'Markette',
      text: `Bugün cumartesi. Zeynep markete gidiyor. Evde süt ve ekmek yok.

Zeynep iki litre süt, bir ekmek ve bir kilo elma alıyor. Muz çok pahalı, bu yüzden muz almıyor. Hepsi yüz lira. Zeynep parayı veriyor ve “Teşekkür ederim” diyor. Sonra eve yürüyor.`,
      q: [
        ['Bugün günlerden ne?', ['Cumartesi', 'Pazar', 'Cuma'], "«Bugün cumartesi»."],
        ['Zeynep nereye gidiyor?', ['Markete', 'Okula', 'Parka'], "Zeynep do'konga ketyapti."],
        ['Zeynep kaç litre süt alıyor?', ['İki', 'Bir', 'Üç'], "«İki litre süt»."],
        ['Zeynep neden muz almıyor?', ['Çünkü muz pahalı', 'Çünkü muz sevmiyor', 'Çünkü markette muz yok'], "«Muz çok pahalı, bu yüzden muz almıyor»."],
        ['Zeynep eve nasıl gidiyor?', ['Yürüyerek', 'Otobüsle', 'Arabayla'], "«Eve yürüyor»."],
      ],
    },
    {
      title: 'Hafta sonu',
      text: `Mehmet hafta sonunu çok seviyor. Cumartesi sabahı geç kalkıyor. Saat onda kahvaltı yapıyor.

Öğleden sonra arkadaşlarıyla parkta futbol oynuyor. Akşam evde film izliyor. Pazar günü büyükannesini ziyaret ediyor. Büyükannesi ona börek yapıyor. Pazar akşamı Mehmet ders çalışıyor.`,
      q: [
        ['Mehmet cumartesi saat kaçta kahvaltı yapıyor?', ['Onda', 'Sekizde', 'Yedide'], "«Saat onda kahvaltı yapıyor»."],
        ['Mehmet parkta ne yapıyor?', ['Futbol oynuyor', 'Kitap okuyor', 'Koşuyor'], "Do'stlari bilan futbol o'ynaydi."],
        ['Mehmet akşam ne yapıyor? (cumartesi)', ['Film izliyor', 'Ders çalışıyor', 'Yemek yapıyor'], "«Akşam evde film izliyor»."],
        ['Mehmet pazar günü kimi ziyaret ediyor?', ['Büyükannesini', 'Öğretmenini', 'Amcasını'], "Buvisini yo'qlaydi."],
        ['Mehmet ne zaman ders çalışıyor?', ['Pazar akşamı', 'Cumartesi sabahı', 'Cumartesi öğleden sonra'], "«Pazar akşamı Mehmet ders çalışıyor»."],
      ],
    },
  ],
};
