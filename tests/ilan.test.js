import test from 'node:test';
import assert from 'node:assert/strict';
import { alanBilgileri, ilanCozumle, eksikBilgiler, dikkatIsaretleri } from '../docs/lib/ilan.js';

test('TL biçimleri ve kira çarpanı kısa kanıtla ayrıştırılır', () => {
  for (const [girdi, beklenen] of [
    ['Kira 8.500 TL', 8500], ['8500₺ kira', 8500], ['Kira 8,5 bin', 8500],
    ['8.500,50 TL/ay', 8500.5], ['Kampüse yakın 8500₺', 8500], ['Aylık kira: 8500', 8500],
  ]) {
    const sonuc = ilanCozumle(girdi + '.\nEşyalı 2+1, depozito 2 kira.');
    assert.equal(sonuc.kira.deger, beklenen, girdi);
    assert.equal(sonuc.oda.deger, '2+1');
    assert.equal(sonuc.depozito.deger, 2);
    assert.equal(sonuc.depozito.birim, 'kira');
    assert.equal(sonuc.depozito.kanit, 'depozito 2 kira');
  }
});

test('ilanın bütün alanları gerçekçi metinden çıkarılır', () => {
  const metin = 'Elazığ, Üniversite Mahallesi. Kampüse 8 dk. Eşyasız stüdyo. Aylık kira 8500₺, depozito 2 kira, aidat 350 TL. Faturalar hariç. 2 kişi kalıyor. Tercihen kadın öğrenci. Kontrat imzalanır. WhatsApp ile randevu. 15 Eylül itibaren müsait.';
  const alan = ilanCozumle(metin);
  assert.deepEqual(Object.keys(alan), Object.keys(alanBilgileri));
  assert.equal(alan.konum.kanit, 'Üniversite Mahallesi');
  assert.equal(alan.cinsiyet.kanit, 'Tercihen kadın öğrenci');
  assert.equal(alan.musaitlik.kanit, '15 Eylül itibaren');
  assert.deepEqual(eksikBilgiler(alan), []);
  assert.deepEqual(dikkatIsaretleri(metin, alan), []);
});

test('eksik alanlar somut sorular üretir', () => {
  const alan = ilanCozumle('Kira 8500 TL, eşyalı.');
  const sorular = eksikBilgiler(alan);
  assert.equal(sorular.length, 10);
  assert.ok(sorular.some(soru => soru.includes('Depozito')));
  assert.ok(!sorular.includes(alanBilgileri.kira[1]));
  assert.equal(ilanCozumle('Güvenli bölgede ve kız öğrenci yurduna yakın.').cinsiyet, undefined);
});

test('her dikkat işareti, şiddeti ve kaynak kanıtıyla yakalanır', () => {
  for (const [metin, kod, siddet] of [
    ['Evi görmeden kapora gönderin', 'erken-odeme', 'yüksek'],
    ['Evi görmeden ön ödeme yapın', 'erken-odeme', 'yüksek'],
    ['Evi görmeden IBAN verin', 'erken-odeme', 'yüksek'],
    ['Yurt dışındayım', 'uzaktan-anahtar', 'yüksek'],
    ['Anahtarı kargoyla gönderirim', 'uzaktan-anahtar', 'yüksek'],
    ['Bugün karar verin', 'acele', 'orta'],
    ['Çok soran var', 'acele', 'orta'],
    ['Öğrenci belgesinin fotoğrafını gönderin', 'belge', 'yüksek'],
    ['Kimlik fotoğrafı gönderin', 'belge', 'yüksek'],
    ['Yalnızca mesajla iletişim', 'sadece-mesaj', 'bilgi'],
    ['Telefon numarası vermiyorum', 'sadece-mesaj', 'bilgi'],
    ['Sözleşme yapılmayacak', 'sozlesme-yok', 'orta'],
    ['Kira 10.000 TL, depozito 30.000,01 TL', 'depozito-siniri', 'yüksek'],
    ['Kira 6.000 TL', 'dusuk-kira', 'orta'],
  ]) {
    const isaret = dikkatIsaretleri(metin, ilanCozumle(metin), { bolgeOrtalamasiTL: '10.000' }).find(m => m.kod === kod);
    assert.ok(isaret, metin);
    assert.equal(isaret.siddet, siddet);
    assert.ok(metin.includes(isaret.kanit));
  }
});

test('meşru kiralama ifadeleri ve eşik üstü kira alarm vermez', () => {
  for (const metin of [
    'Depozito 1 kira, sözleşme yapılır, evi gezebilirsiniz.',
    'Kira 8500 TL. Depozito 3 kira. Evi görmeden kapora göndermeyin. İsterseniz WhatsApp veya telefon.',
    'Kira 10.000 TL, depozito 30.000 TL. Kimlik fotoğrafı göndermeyin. Evi görmeden ön ödeme istemiyoruz.',
    'Kira 6.001 TL. Kapora evi görmeden istenmez.',
    'Ev yalnızca mesajla kiralanmaz; sözleşme yapılır.',
  ]) {
    // Son ifade yazılı kanalın tek başına yeterli olmadığını söylüyor.
    assert.deepEqual(dikkatIsaretleri(metin, ilanCozumle(metin), { bolgeOrtalamasiTL: 10000 }), [], metin);
  }
});

test('TBK eşiğini kira tutarı olmadan çarpan üzerinden değerlendirir', () => {
  assert.equal(dikkatIsaretleri('Depozito 4 kira')[0].kod, 'depozito-siniri');
  assert.deepEqual(dikkatIsaretleri('Depozito 3 kira'), []);
  assert.deepEqual(dikkatIsaretleri('Depozito 40.000 TL'), []);
});

test('para sınırları ondalık karşılaştırma hatasına düşmez', () => {
  assert.deepEqual(dikkatIsaretleri('Kira 0,29 TL, depozito 0,87 TL.'), []);
  assert.equal(dikkatIsaretleri('Kira 0,29 TL, depozito 0,88 TL.')[0].kod, 'depozito-siniri');
});

test('şef regresyonları: IBAN kaporası, ekli kimlik isteği, kişi başı kira', () => {
  const sahte = "Kampüse 5 dk, 1+1 eşyalı ev sadece 3500₺!! Kaporayı IBAN'a yatırın, evi görmeden ayırtırım. Kimlik fotoğrafınızı da atın.";
  const kodlar = dikkatIsaretleri(sahte).map(x => x.kod);
  assert.ok(kodlar.includes('erken-odeme'));
  assert.ok(kodlar.includes('belge'));
  for (const meru of ["Depozito ve ilk kira sözleşme imzalandıktan sonra IBAN'a yatırılır.", 'Kaporayı evi gördükten sonra yatırınız, sözleşme yapılır.', "Kira her ayın 5'inde IBAN'a gönderilir."]) {
    assert.deepEqual(dikkatIsaretleri(meru), [], meru);
  }
  const oda = 'Ev arkadaşı arıyorum, 3+1 evde bir oda boş. Kişi başı 4 bin TL, faturalar dahil.';
  assert.ok(!dikkatIsaretleri(oda, undefined, { bolgeOrtalamasiTL: 9000 }).some(x => x.kod === 'dusuk-kira'));
});
