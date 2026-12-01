module.exports = {
  level: 'A2',
  durationMin: 12,
  tests: [
    {
      title: 'Yeni ev',
      text: `Geçen ay yeni bir eve taşındık. Eski evimiz şehir merkezindeydi. Orası çok gürültülüydü ve evimiz küçüktü. Yeni evimiz ise şehrin dışında, sakin bir mahallede.

Yeni evde üç oda var, bu yüzden artık kendi odam var. Evin önünde küçük bir bahçe de bulunuyor. Annem oraya domates ve biber ekecek. Tek sorun, okulumun biraz uzakta kalması. Eskiden okula on dakikada yürüyordum, şimdi otobüsle yarım saatte gidiyorum. Yine de yeni evimizi daha çok seviyorum.`,
      q: [
        ['Aile ne zaman taşındı?', ['Geçen ay', 'Geçen yıl', 'Dün'], "«Geçen ay yeni bir eve taşındık»."],
        ['Eski ev nasıldı?', ['Gürültülü bir yerde ve küçük', 'Sakin bir yerde ve büyük', 'Şehrin dışında ve eski'], "Eski uy markazda, shovqinli va kichik edi."],
        ['Anne bahçeye ne ekecek?', ['Domates ve biber', 'Çiçek ve ağaç', 'Elma ve armut'], "«Domates ve biber ekecek»."],
        ['Yazar şimdi okula nasıl gidiyor?', ['Otobüsle', 'Yürüyerek', 'Bisikletle'], "Hozir avtobusda yarim soatda boradi."],
        ['Yazar yeni ev hakkında ne düşünüyor?', ['Sorun olsa da onu daha çok seviyor', 'Eski evi daha çok istiyor', 'Okul uzak olduğu için hiç sevmiyor'], "«Yine de yeni evimizi daha çok seviyorum»."],
      ],
    },
    {
      title: 'Doktorda',
      text: `Selin dün akşamdan beri kendini kötü hissediyordu. Boğazı ağrıyordu ve ateşi vardı. Sabah annesi onu doktora götürdü.

Doktor Selin'i muayene etti. “Üşütmüşsün, önemli bir şey değil,” dedi. Ona bir şurup yazdı. Şurubu günde üç kez, yemekten sonra içmesini söyledi. Ayrıca bol su içmesini ve iki gün evde dinlenmesini istedi. Selin cuma günü bir doğum günü partisine gitmek istiyordu. Doktor, cumaya kadar iyileşirse gidebileceğini söyledi.`,
      q: [
        ["Selin'in şikâyeti neydi?", ['Boğaz ağrısı ve ateş', 'Diş ağrısı', 'Karın ağrısı'], "Tomog'i og'rigan va isitmasi bo'lgan."],
        ["Selin'i doktora kim götürdü?", ['Annesi', 'Babası', 'Öğretmeni'], "«Annesi onu doktora götürdü»."],
        ['Şurup ne zaman içilecek?', ['Yemekten sonra, günde üç kez', 'Yemekten önce, günde iki kez', 'Yalnız gece yatmadan önce'], "«Günde üç kez, yemekten sonra»."],
        ['Doktor kaç gün dinlenmesini istedi?', ['İki gün', 'Üç gün', 'Bir hafta'], "«İki gün evde dinlenmesini istedi»."],
        ['Selin partiye gidebilecek mi?', ['Cumaya kadar iyileşirse gidebilecek', 'Hayır, kesinlikle gidemeyecek', 'Evet, hasta olsa bile gidebilecek'], "Ruxsat shartli: tuzalsa boradi."],
      ],
    },
    {
      title: "Dostuma mektup",
      text: `Sevgili Emre,

Nasılsın? Ben iyiyim. Bir haftadır Antalya'dayım. Ailemle küçük bir otelde kalıyoruz. Otel denize çok yakın.

Hava çok sıcak, bu yüzden sabahları yüzüyoruz, öğlenleri ise otelde dinleniyoruz. Dün eski şehri gezdik. Dar sokaklarda yürüdük ve dondurma yedik. Sana küçük bir hediye aldım ama ne olduğunu şimdi söylemeyeceğim. Pazartesi günü eve döneceğiz. Döner dönmez seni arayacağım.

Sevgiler,
Kerem`,
      q: [
        ['Mektubu kim yazdı?', ['Kerem', 'Emre', 'Ali'], "Xat oxirida «Sevgiler, Kerem»."],
        ['Kerem ne kadar zamandır Antalya\'da?', ['Bir haftadır', 'Bir aydır', 'İki gündür'], "«Bir haftadır Antalya'dayım»."],
        ['Öğlenleri ne yapıyorlar?', ['Otelde dinleniyorlar', 'Denizde yüzüyorlar', 'Şehri geziyorlar'], "Issiq bo'lgani uchun tushda dam oladi."],
        ['Kerem hediye hakkında ne diyor?', ['Ne olduğunu henüz söylemeyecek', 'Hediyeyi postayla gönderdi', 'Hediyeyi henüz almadı'], "Sovg'a olingan, lekin nimaligi sir."],
        ["Kerem Emre'yi ne zaman arayacak?", ['Eve döner dönmez', 'Pazartesiden önce', 'Gelecek yaz'], "«Döner dönmez seni arayacağım»."],
      ],
    },
    {
      title: 'Spor salonu',
      text: `DUYURU

Mahallemizin spor salonu 1 Mart'ta yeniden açılıyor. Salon hafta içi her gün saat 07.00 ile 22.00 arasında, hafta sonu ise 09.00 ile 18.00 arasında açık olacak.

Öğrenciler için aylık ücrette yüzde yirmi indirim var. İndirimden yararlanmak için öğrenci kartınızı getirmeniz gerekiyor. İlk hafta bütün dersler ücretsiz. Yüzme havuzu hâlâ tamir edildiği için nisan ayında açılacak. Salona gelirken yanınızda temiz spor ayakkabı ve havlu getirmeyi unutmayın.`,
      q: [
        ["Spor salonu ne zaman açılıyor?", ["1 Mart'ta", "1 Nisan'da", 'Gelecek hafta sonu'], "«1 Mart'ta yeniden açılıyor»."],
        ['Cumartesi günü salon saat kaçta kapanıyor?', ["18.00'de", "22.00'de", "09.00'da"], "Dam olish kunlari 09.00–18.00."],
        ['İndirim için ne gerekli?', ['Öğrenci kartı', 'Kimlik fotoğrafı', 'Aile belgesi'], "Talaba guvohnomasi kerak."],
        ['Yüzme havuzu neden henüz açılmıyor?', ['Tamir edildiği için', 'Su pahalı olduğu için', 'Hava soğuk olduğu için'], "«Hâlâ tamir edildiği için»."],
        ['Salona gelen kişi yanında ne getirmeli?', ['Spor ayakkabı ve havlu', 'Yiyecek ve içecek', 'Mayo ve gözlük'], "E'lonning oxirgi gapi."],
      ],
    },
  ],
};
