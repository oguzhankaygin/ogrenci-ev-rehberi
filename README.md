# Öğrenci Ev Rehberi

Öğrencilerin kiralık ev ilanlarını incelemesine, potansiyel ev arkadaşlarıyla beklentilerini karşılaştırmasına ve ev giderlerini hesaplamasına yardımcı olan Türkçe, statik bir uygulama.

[Tarayıcıda kullan](https://oguzhankaygin.github.io/ogrenci-ev-rehberi/)

Telefonda tarayıcı menüsündeki **Ana ekrana ekle** (iPhone’da Paylaş → Ana Ekrana Ekle) seçeneğiyle uygulama gibi açabilirsin; bir kez açıldıktan sonra internetsiz de çalışır. İlan metni, anket cevapları ve giderler tarayıcıdan çıkmaz.

## Kullanım

1. **İlan kontrolü:** İlanı yapıştır veya iki temsilî ilandan birini yükle. Bölge ortalamasını biliyorsan TL cinsinden gir. Alanları, kısa kanıtları ve dikkat işaretlerini incele. Eksik bilgi sorularını kopyalayabilir ve evi gezerken kontrol listesini kullanabilirsin.
2. **Ev arkadaşı uyumu:** Tercih ve önem düzeylerini işaretle. Paylaşım bağlantısını karşı tarafa gönder ve onun kodunu ya da bağlantısını kendi ekranına yapıştır. Karşılaştırmada ortak tercihler, görüşme konuları ve kesin kural çatışmaları ayrı gösterilir. Doldurulabilir anlaşma taslağını kopyalayabilir, Markdown olarak indirebilir veya yazdırabilirsin.
3. **Gider paylaşımı:** Kira, faturalar ve kişileri gir. Toplam, seçimine göre eşit, oda alanıyla orantılı veya verdiğin göreli ağırlıklara göre bölünür. Gerçekleşen harcamalarda ödeyeni ve paylaşanları seç. CSV, hesaplanmış aylık payları, girilmiş harcamaları ve transferleri içerir.
4. **Gerçek maliyet:** İki evle başla, gerekirse **Seçenek ekle** ile dört eve çık. İlanı yapıştırıp **İlandan doldur** düğmesini kullan veya İlan kontrolü sonucundan ilanı karşılaştırmaya ekle. Ev giderlerini toplam, ulaşımı kişi başı gir. **Maliyetleri karşılaştır** ile kişi başı aylık kalemleri, en ucuz seçeneğe farkı ve başlangıç nakdini gör. Tabloyu CSV veya Markdown olarak kopyalayabilir ve indirebilirsin.
   Sonucun altındaki **Bütçeme ekle** bağlantısı seçtiğin evin kişi başı kira, aidat, fatura ve komisyon payını [Kampüs Cebim](https://oguzhankaygin.github.io/kampus-cebim/)’de “Barınma”, ulaşımı “Ulaşım” gideri olarak ekler; oradaki diğer kalemler korunur, başka bir evi eklersen aynı kalemler güncellenir. Bağlantıya yalnızca tutarlar girer; ilan ve ev adı girmez. Depozito geri alınacak para olduğundan eklenmez.
5. **Claude ile inceleme:** İstemi önce gözden geçir ve gerekirse kişisel bilgileri çıkar. Kısa istemi doğrudan açabilir, uzun istemi kopyalayıp kendi Claude hesabına yapıştırabilirsin. Dönen JSON metnini ilgili bölüme yapıştır.

## Veriler ve sınırlamalar

- İlan taslağı, kendi anket cevapların, kontrol listesi, tema, gider kayıtları ve maliyet karşılaştırmasındaki evler bu tarayıcıda saklanır. **Verilerimi sil** uygulamanın yerel kaydını ve açık sonuçları temizler. İndirdiğin veya paylaştığın kopyalar sende kalır.
- Uygulama otomatik olarak ilan veya anket verisi aktarmaz. Paylaşım kodu şifreli değildir ve cevapları içerir. Üretilen bağlantı kodu `#?uyum=…` bölümünde taşır, böylece statik sunucuya giden istekte yer almaz. Açılışta bu bölüm temizlenir. Claude’a gönderim öğrencinin seçimine bağlıdır.
- İlan alanları ve işaretler, bilinen Türkçe ifadelere göre çıkarılır. İfadeler atlanabilir veya yanlış yorumlanabilir. Para ve sözleşmeyle ilgili bilgiler hukuki tavsiye değildir. [TBK m. 342 metni](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.6098.pdf).
- Uyum yüzdesi seçilen seçeneklerin eşitliğine ve iki kişinin verdiği en yüksek önem düzeyine göre hesaplanır. Esnek cevaplar ("Birlikte belirleyelim" gibi) ve bir ölçekte komşu seçenekler (temizlik sıklığı, bütçe aralığı gibi) yarım puan alır ve "Yakın tercih" olarak gösterilir; kesin kural çatışması yalnızca tamamen farklı tercihlerde sayılır. Cinsiyet tercihi yalnızca açık ilan ifadesi bulunduğunda aktarılır.
- Aylık toplam kuruş olarak bölünür ve artan kuruşlar en büyük küsuratlı paylara, eşitlikte kişi sırasına göre dağıtılır. Harcamalar ve aylık pay hesabı ayrı tutulur. Arayüz harcamalarda ve kira hesabında 10 farklı kişiyi destekler. Harcama kayıtları kişi adını kaydedildiği haliyle saklar.
- Gerçek maliyet hesabı komisyon ve kurulumu kalınacak süreye böler. Süre boş veya 0 ise 12 ay kullanılır. Depozito başlangıç nakdine girer ve aylık toplamın dışında ayrı gösterilir. Ulaşımda günlük toplam ile ayda gidilen gün sayısının çarpımı ve aylık kart tutarı girilmişse ucuz olan kullanılır. Boş tutarlara tahmin eklenmez. Bu kalemler hesapta sıfır sayıldığı için eksik veriler sıralamayı değiştirebilir. Masraf yoksa 0 gir. Kira, aidat, faturalar ve tek seferlik giderlerin kişi başı kalemleri ayrı ayrı kuruşa yuvarlanır.
- İlk başarılı açılışta servis çalışanı uygulama dosyalarını önbelleğe alır. Sonraki açılışlarda dört araç çevrimdışı çalışır. Claude ve dış kaynaklar internet bağlantısı gerektirir.
- Bir ilan panosu, eşleştirme hesabı veya sunucu uygulaması bulunmaz.

## Gerekli bilgiler

- Çalıştırmak için modern bir tarayıcı yeterli. Yerel deneme için `python3 -m http.server 8000 --directory docs` komutundan sonra `http://localhost:8000/` adresini aç.
- GitHub Pages ayarlarında yayın kaynağı olarak ilgili dalın `/docs` klasörünü seç. Uygulama göreli bağlantılar kullanır.
- Test için Node.js 22 ile `npm test` çalıştır. Sözdizimi için `find docs tests -name '*.js' -exec node --check {} \;` çalıştır.
- Yayınlanan uygulama dosyaları değiştiğinde `docs/sw.js` içindeki önbellek sürümünü ve gerektiğinde dosya listesini güncelle.
- Lisans MIT, Orkestra katkıcıları.
- İsteğe bağlı: şehir/mahalle bazında doğrulanmış kira ortalaması kaynağı (şu an öğrenci kendisi giriyor) ve dikkat işaretleri ile güvenli kiralama listesinin bir hukukçu ya da tüketici derneği tarafından gözden geçirilmesi. Dikkat işaretleri kesin hüküm değildir; yasal bilgi yalnızca TBK m.342 (depozito üç aylık kirayı aşamaz).
