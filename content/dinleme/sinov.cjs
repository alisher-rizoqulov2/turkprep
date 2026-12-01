// SINOV uchun original Dinleme matnlari. O'qituvchi tekshirmagan.
// `text` ham ovozga aylantiriladi, ham audio matni (transkript) bo'lib saqlanadi.
// Savol: [savol, [variantlar], to'g'ri variant raqami (0 dan)]
module.exports = [
  {
    file: 'tanisma', level: 'A1', durationMin: 8, title: 'Tanışma',
    text: 'Merhaba. Benim adım Elif. Yirmi yaşındayım. Ankara\'da yaşıyorum. Üniversitede öğrenciyim. '
      + 'Annem hemşire, babam şoför. Bir erkek kardeşim var. Boş zamanlarımda resim yapıyorum.',
    questions: [
      ['Elif kaç yaşında?', ['On iki', 'Yirmi', 'Otuz'], 1],
      ['Elif nerede yaşıyor?', ['Ankara', 'İzmir', 'Bursa'], 0],
      ['Elif\'in annesi ne iş yapıyor?', ['Öğretmen', 'Şoför', 'Hemşire'], 2],
      ['Elif boş zamanlarında ne yapıyor?', ['Resim yapıyor', 'Yüzüyor', 'Yemek pişiriyor'], 0],
    ],
  },
  {
    file: 'kafe', level: 'A1', durationMin: 8, title: 'Kafede sipariş',
    text: 'Hoş geldiniz. Ne istersiniz? Bir çay ve bir peynirli tost istiyorum. Çay şekerli mi olsun? '
      + 'Hayır, şekersiz olsun. Başka bir şey ister misiniz? Evet, bir şişe su da alabilir miyim? Tabii, hemen getiriyorum.',
    questions: [
      ['Müşteri ne içmek istiyor?', ['Kahve ve süt', 'Çay ve su', 'Sadece meyve suyu'], 1],
      ['Çay nasıl olacak?', ['Şekersiz', 'Çok şekerli', 'Sütlü'], 0],
      ['Müşteri ne yemek istiyor?', ['Çorba', 'Pasta', 'Peynirli tost'], 2],
    ],
  },
  {
    file: 'otobus', level: 'A2', durationMin: 10, title: 'Otogarda duyuru',
    text: 'Sayın yolcularımız, dikkat lütfen. Saat on dörtte Konya\'ya hareket edecek olan otobüsümüz, '
      + 'yoğun trafik nedeniyle otuz dakika gecikecektir. Otobüsümüz beş numaralı perondan kalkacaktır. '
      + 'Beklerken ikinci kattaki bekleme salonunu kullanabilirsiniz. Anlayışınız için teşekkür ederiz.',
    questions: [
      ['Otobüs nereye gidiyor?', ['Konya', 'Ankara', 'Antalya'], 0],
      ['Otobüs neden gecikiyor?', ['Hava kötü olduğu için', 'Trafik yoğun olduğu için', 'Otobüs bozulduğu için'], 1],
      ['Otobüs hangi perondan kalkacak?', ['İki', 'On dört', 'Beş'], 2],
      ['Bekleme salonu nerede?', ['İkinci katta', 'Beşinci peronun yanında', 'Binanın dışında'], 0],
    ],
  },
  {
    file: 'randevu', level: 'A2', durationMin: 10, title: 'Telefonda randevu',
    text: 'Alo, iyi günler. Diş doktorundan randevu almak istiyorum. Tabii efendim. Çarşamba sabahı uygun mu? '
      + 'Maalesef çarşamba günü işteyim. O zaman cuma öğleden sonra saat üçte gelebilir misiniz? '
      + 'Evet, cuma saat üç benim için çok uygun. Adınızı alabilir miyim? Adım Murat Kaya. '
      + 'Teşekkürler Murat Bey. Lütfen on dakika erken gelin.',
    questions: [
      ['Murat hangi doktordan randevu alıyor?', ['Göz doktoru', 'Diş doktoru', 'Çocuk doktoru'], 1],
      ['Murat çarşamba günü neden gelemiyor?', ['İşte olduğu için', 'Hasta olduğu için', 'Şehir dışında olduğu için'], 0],
      ['Randevu ne zaman?', ['Çarşamba sabahı', 'Cuma sabahı', 'Cuma saat üçte'], 2],
      ['Murat\'tan ne isteniyor?', ['On dakika erken gelmesi', 'Tekrar araması', 'Kimliğini göndermesi'], 0],
    ],
  },
  {
    file: 'kutuphane', level: 'B1', durationMin: 12, title: 'Kütüphanede yeni kurallar',
    text: 'Değerli üyelerimiz, kütüphanemizde gelecek aydan itibaren bazı değişiklikler olacak. '
      + 'Hafta içi kapanış saatimiz akşam altıdan akşam sekize uzatılacak. Böylece çalışan üyelerimiz de '
      + 'kütüphaneden rahatça yararlanabilecek. Ayrıca bir kitabı artık on beş gün yerine üç hafta '
      + 'boyunca evinizde tutabileceksiniz. Ancak aynı anda en fazla dört kitap alabilirsiniz. '
      + 'Hafta sonu çalışma saatlerimizde ise herhangi bir değişiklik yoktur.',
    questions: [
      ['Hafta içi kütüphane saat kaçta kapanacak?', ['Altıda', 'Yedide', 'Sekizde'], 2],
      ['Kapanış saati neden uzatılıyor?', ['Çalışan üyeler de yararlanabilsin diye', 'Yeni kitaplar geldiği için', 'Hafta sonu kapalı olacağı için'], 0],
      ['Bir kitap ne kadar süre ödünç alınabilecek?', ['On beş gün', 'Üç hafta', 'Bir ay'], 1],
      ['Aynı anda en fazla kaç kitap alınabilir?', ['Üç', 'Dört', 'Beş'], 1],
      ['Hafta sonu saatleri için ne söyleniyor?', ['Değişmeyecek', 'Kısalacak', 'Uzayacak'], 0],
    ],
  },
];
