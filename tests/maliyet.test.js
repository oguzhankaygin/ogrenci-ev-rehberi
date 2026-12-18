import test from 'node:test';
import assert from 'node:assert/strict';
import { secenekOlustur, aylikMaliyet, karsilastir, maliyetCsv, maliyetMarkdown } from '../docs/lib/maliyet.js';

const ilan = 'Bornova, Kazımdirik Mahallesi. Kampüse yürüyerek 10 dakika. Eşyalı 2+1. Kira 14.500 TL, aidat 600 TL, depozito 2 kira. Faturalar kiraya dahil değil.';
const ilanA = 'Kampüse 5 dk yürüme mesafesinde 2+1 eşyalı daire. Kira 12.000 TL, aidat 750 TL. Depozito 2 kira. Emlakçı komisyonu 1 kira + KDV. Faturalar kiracıya aittir.';
const ilanB = 'Merkeze uzak 3+1, aylık 10.500₺, faturalar dahil değil, aidat yok, depozito 21.000 TL, sahibinden.';
const evA = secenekOlustur({
  ad: 'A', ilanMetni: ilanA, kisiSayisi: 2, kalinacakAy: 10,
  faturalar: { elektrik: 900, dogalgaz: 1500, su: 300, internet: 450 },
});
const evB = secenekOlustur({
  ad: 'B', ilanMetni: ilanB, kisiSayisi: 2, kalinacakAy: 10,
  ulasim: { gunluk_tl: 70, gunSayisi: 22, aylikKart_tl: 1200 },
});
const tam = {
  ad: 'Bornova', kira: '14.500', aidat: 600, depozito: '2 kira', komisyon: 1200, kurulum: 4800,
  faturalar: { elektrik: 360, dogalgaz: 720, su: 200, internet: 320 },
  ulasim: { gunluk_tl: 27, gunSayisi: 20, aylikKart_tl: 450 }, kisiSayisi: 2, kalinacakAy: 10,
};

test('kişi başı aylık kalemleri ve depozitolu başlangıç nakdini hesaplar', () => {
  const sonuc = aylikMaliyet(secenekOlustur(tam));
  assert.deepEqual(sonuc.kalemler, {
    kira: 725000, aidat: 30000, faturalar: 80000, ulasim: 45000, tekSeferlikler: 30000,
  });
  assert.equal(sonuc.toplamKurus, 910000);
  assert.equal(sonuc.depozito, 1450000);
  assert.equal(sonuc.baslangicNakdi, 2475000);
  assert.match(sonuc.depozitoNotu, /bağlanan para/);
  assert.deepEqual(sonuc.eksikler, []);
});

test('ulaşımda uygun tam girdiyi, ikisi de varsa ucuz olanı kullanır', () => {
  for (const [ulasim, beklenen] of [
    [{ gunluk_tl: 10, gunSayisi: 20, aylikKart_tl: 450 }, 20000],
    [{ gunluk_tl: 10, gunSayisi: 20 }, 20000],
    [{ gunluk_tl: 10, aylikKart_tl: 450 }, 45000],
    [{ gunluk_tl: 10, gunSayisi: 20, aylikKart_tl: 0 }, 0],
  ]) assert.equal(aylikMaliyet({ ...tam, ulasim }).kalemler.ulasim, beklenen);
});

test('dahil faturaları saymaz, sıfır veya boş konaklama süresini 12 ay alır', () => {
  for (const kalinacakAy of [0, '', undefined]) {
    const sonuc = aylikMaliyet({ ...tam, kalinacakAy, faturalarDahil: true, faturalar: {} });
    assert.equal(sonuc.faturaNotu, 'dahil');
    assert.equal(sonuc.kalemler.faturalar, 0);
    assert.equal(sonuc.kalemler.tekSeferlikler, 25000);
    assert.equal(sonuc.kalinacakAy, 12);
    assert.match(sonuc.sureNotu, /12 ay varsayıldı/);
    assert.deepEqual(sonuc.eksikler, []);
  }
});

test('yuvarlanan kalemlerin toplamı kuruş olarak birebir eşittir', () => {
  const sonuc = aylikMaliyet({ ...tam, kira: '10,01', aidat: '0,01', kurulum: '0,01', komisyon: '0,01' });
  assert.equal(sonuc.kalemler.kira, 501);
  assert.equal(sonuc.kalemler.aidat, 1);
  assert.equal(sonuc.toplamKurus, 125502);
  assert.equal(sonuc.toplamKurus, Object.values(sonuc.kalemler).reduce((a, b) => a + b));
});

test('etiket kirası sıralaması ile kişi başı toplamı ayırır ve farkı gösterir', () => {
  const sonuc = karsilastir([{ ...tam, ad: 'A', kira: 14000, kisiSayisi: 1 }, { ...tam, ad: 'B' }]);
  assert.deepEqual(sonuc.liste.map(s => [s.ad, s.farkKurus]), [['B', 0], ['A', 815000]]);
  assert.equal(sonuc.etiketGercekFarkli, true);
  assert.equal(karsilastir([tam, { ...tam, kisiSayisi: 1 }]).etiketGercekFarkli, false);
});

test('gerçekçi ilandan tutarları alır ve elle girilen değerleri korur', () => {
  const secenek = secenekOlustur({ ilanMetni: ilan, kira: 15000, aidat: 0, kisiSayisi: 2 });
  assert.equal(secenekOlustur({ ilanMetni: ilan }).kira, 14500);
  assert.equal(secenekOlustur({ ilanMetni: ilan }).aidat, 600);
  assert.equal(secenek.depozito, '2 kira');
  assert.equal(secenek.faturalarDahil, false);
  assert.equal(secenek.aidat, 0);
  assert.equal(aylikMaliyet(secenek).depozito, 1500000);
  assert.equal(secenekOlustur({ ilanMetni: 'Kira 8.500 TL. Aidat kiraya dahil. Depozito istenmiyor.' }).depozito, 0);
  const dahil = ilan.replace('dahil değil', 'dahil');
  assert.equal(secenekOlustur({ ilanMetni: dahil }).faturalarDahil, true);
  assert.equal(secenekOlustur({ ilanMetni: dahil, faturalarDahil: false }).faturalarDahil, false);
  const kismi = ilan.replace('Faturalar kiraya dahil değil.', 'İnternet dahil. Elektrik, su ve doğalgaz kiracıya ait.');
  assert.equal(secenekOlustur({ ilanMetni: kismi }).faturalarDahil, undefined);
});

test('fatura tahmini uydurmaz ve açıkça girilen sıfırı eksik saymaz', () => {
  const sonuc = karsilastir([{ ...tam, ad: 'B evi', faturalar: {} }, { ...tam, ad: 'C evi', faturalar: { su: 0 } }]);
  assert.equal(sonuc.liste[0].kalemler.faturalar, 0);
  assert.deepEqual(sonuc.eksikKalemler, ['B evi · Fatura tahmini girilmedi.', 'C evi · Bazı fatura tahminleri eksik.']);
});

test('A ilanındaki bir kira komisyonuna KDV ekler ve kişi başına 10 aya böler', () => {
  const sonuc = aylikMaliyet(evA);
  assert.equal(evA.faturalarDahil, false);
  assert.equal(sonuc.komisyonKurus, 1440000);
  assert.equal(sonuc.komisyonNotu, 'KDV %20 eklendi');
  assert.equal(sonuc.kalemler.tekSeferlikler, 72000);
  assert.equal(sonuc.kalemler.ulasim, 0);
  assert.equal(sonuc.ulasimNotu, 'yürüyerek');
  assert.equal(sonuc.eksikKritik, false);
  assert.deepEqual(sonuc.eksikler, []);
  assert.equal(aylikMaliyet({ ...evA, kira: 10000 }).komisyonKurus, 1200000);
});

test('TL tutarını, hizmet bedelini ve komisyonsuz ilanı okur, elle girilen sıfırı korur', () => {
  for (const [ifade, tutar] of [
    ['Komisyon 15.000 TL', 1500000],
    ['Hizmet bedeli 1 kira', 1200000],
    ['Komisyon yok', 0],
    ['Sahibinden', 0],
  ]) {
    const secenek = secenekOlustur({ ilanMetni: `Kira 12.000 TL. ${ifade}.` });
    assert.equal(aylikMaliyet(secenek).komisyonKurus, tutar);
  }
  assert.equal(aylikMaliyet({ ...evA, komisyon: 0 }).komisyonNotu, '');
  assert.equal(secenekOlustur({ ilanMetni: 'Hizmet bedeli 15.000 TL.' }).kira, undefined);
});

test('B ilanının fatura eksiği, hesaplanan tutarı düşük olsa da sıralamayı belirsiz yapar', () => {
  const sonuc = karsilastir([evA, evB]);
  assert.equal(sonuc.siralamaKesin, false);
  assert.deepEqual(sonuc.siralamaAciklamalari, ['B için fatura girilmedi; gerçek maliyet daha yüksek olabilir.']);
  const [b, a] = sonuc.liste;
  assert.equal(b.ad, 'B');
  assert.equal(b.komisyonKurus, 0);
  assert.equal(b.kalemler.ulasim, 120000);
  assert.equal(b.kalemler.faturalar, 0);
  assert.equal(b.eksikKritik, true);
  assert.equal(a.eksikKritik, false);
  assert.equal(karsilastir([evA, { ...evB, faturalarDahil: true }]).siralamaKesin, true);
  const ulasimsiz = karsilastir([{ ...evB, faturalarDahil: true, ulasim: { gunluk_tl: 70 } }]);
  assert.equal(ulasimsiz.siralamaKesin, false);
  assert.match(ulasimsiz.siralamaAciklamalari[0], /B için ulaşım girilmedi/);
});

test('kurulum ve komisyon isteğe bağlıdır, eksik depozito bilgi notunda kalır', () => {
  const secenek = { ...tam, kurulum: undefined, komisyon: undefined, depozito: undefined };
  const sonuc = aylikMaliyet(secenek);
  assert.deepEqual(sonuc.eksikler, []);
  assert.equal(sonuc.depozitoNotu, 'Depozito girilmedi.');
  for (const ilanMetni of ['Emlak ofisinden', 'Emlakçıdan kiralık', 'Komisyon ödenir']) {
    assert.deepEqual(aylikMaliyet({ ...secenek, ilanMetni }).eksikler, ['İlandaki komisyon tutarı okunamadı.']);
    assert.deepEqual(aylikMaliyet({ ...secenek, ilanMetni, komisyon: 0 }).eksikler, []);
  }
});

test('yürüme ifadelerini okur, kaldırılan onayı korur ve ulaşım girdilerine geri döner', () => {
  for (const ilanMetni of ['Yürüme mesafesinde', 'Yürüyerek 7 dk', 'Kampüse 8 dk yürüme']) {
    const secenek = secenekOlustur({ ...tam, ilanMetni });
    assert.equal(secenek.yuruyerek, true);
    assert.equal(aylikMaliyet(secenek).kalemler.ulasim, 0);
    const onayKaldirildi = secenekOlustur({ ...secenek, yuruyerek: false });
    assert.equal(onayKaldirildi.yuruyerek, false);
    assert.equal(aylikMaliyet(onayKaldirildi).kalemler.ulasim, 45000);
    assert.equal(aylikMaliyet({ ...onayKaldirildi, ulasim: {} }).eksikKritik, true);
  }
});

test('CSV ayraç ve formül, Markdown tablo ve HTML karakterlerini kaçırır', () => {
  const karsilastirma = karsilastir([{ ...tam, ad: '=A,"B"|<b>\nC', faturalarDahil: true }]);
  const csv = maliyetCsv(karsilastirma);
  assert.ok(csv.includes(`\r\n"'=A,""B""|<b>\nC",`));
  assert.ok(csv.includes('"0.00 (dahil)"'));
  const md = maliyetMarkdown(karsilastirma);
  assert.ok(md.includes('=A,&#34;B&#34;&#124;&#60;b&#62; C'));
  assert.equal(md.split('\n').length, 3);
  assert.ok(!md.includes('varsayıldı'));
});

test('100 KB yapıştırılan metni ısınmadan sonra 200 ms altında ön doldurur', () => {
  for (const ilanMetni of ['a'.repeat(100000), '{'.repeat(100000), '-\n'.repeat(50000), ' '.repeat(99999) + '{']) {
    secenekOlustur({ ilanMetni });
    const bas = performance.now();
    const secenek = secenekOlustur({ ilanMetni });
    const sure = performance.now() - bas;
    assert.equal(secenek.kira, undefined);
    assert.ok(sure < 200, `${JSON.stringify(ilanMetni.slice(0, 6))}: ${sure.toFixed(1)} ms`);
  }
});

test('Kampüs Cebim aktarımı: barınma ve ulaşım kalemleri', async () => {
  const { butceKalemleri, kampusCebimBaglantisi } = await import('../docs/lib/butce-aktar.js');
  const s = { kalemler: { kira: 500000, aidat: 50000, faturalar: 60000, tekSeferlikler: 15050, ulasim: 90000 } };
  assert.deepEqual(butceKalemleri(s), [['Barınma (Öğrenci Ev Rehberi)', 6251, 'Barınma'], ['Ulaşım (Öğrenci Ev Rehberi)', 900, 'Ulaşım']]);
  const p = new URLSearchParams(new URL(kampusCebimBaglantisi(s)).hash.slice(2));
  assert.equal(p.get('gider'), '1');
  assert.deepEqual(p.getAll('tutar'), ['6251', '900']);
  assert.deepEqual(p.getAll('kategori'), ['Barınma', 'Ulaşım']);
  assert.deepEqual(butceKalemleri({ kalemler: { ...s.kalemler, ulasim: 0 } }).length, 1);
  assert.equal(kampusCebimBaglantisi({ kalemler: { kira: 0, aidat: 0, faturalar: 0, tekSeferlikler: 0, ulasim: 0 } }), null);
});
