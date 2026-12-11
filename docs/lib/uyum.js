export const sorular = [
  ['uyku', 'Uyku ve kalkış saatleri', 'Erken yatar, erken kalkarım', 'Geç yatar, geç kalkarım', 'Saatlerim değişir'],
  ['sessizlik', 'Sessiz saatler', '22.00–08.00', '00.00–08.00', 'Birlikte belirleyelim'],
  ['temizlik', 'Temizlik sıklığı', 'Günlük', 'Haftada birkaç kez', 'Haftalık'],
  ['isBolumu', 'Temizlik iş bölümü', 'Haftalık sıra', 'Sabit görevler', 'Birlikte temizlik'],
  ['misafir', 'Misafir ve gece kalan misafir', 'Gece kalınmasın', 'Önceden ortak onayla kalabilir', 'Haber vererek kalabilir', 'Evde misafir istemem'],
  ['sigara', 'Sigara', 'Evde ve balkonda içilmesin', 'Sadece balkonda', 'Belirlenen alanda olabilir'],
  ['alkol', 'Alkol', 'Evde olmasın', 'Kişisel tercihe bağlı', 'Ortak kuralla olabilir'],
  ['hayvan', 'Evcil hayvan', 'Evde hayvan olmasın', 'Birlikte karar verelim', 'Evcil hayvanla yaşarım'],
  ['ders', 'Ders çalışma ortamı', 'Özellikle gündüz sessizlik', 'Özellikle akşam sessizlik', 'Odamda çalışırım, esneğim'],
  ['alisveris', 'Ortak alışveriş', 'Tamamen ayrı', 'Temel sarf malzemeleri ortak', 'Sarf ve gıda ortak'],
  ['butce', 'Kişi başı aylık ev bütçesi', '5.000 TL altı', '5.000–7.999 TL', '8.000–11.999 TL', '12.000 TL ve üzeri'],
  ['isitma', 'Isıtma ve fatura tutumu', 'Tasarruf öncelikli', 'Konfor öncelikli', 'Ortak bütçe sınırı belirleyelim'],
  ['mutfak', 'Mutfak kullanımı', 'Her gün pişiririm', 'Haftada birkaç kez pişiririm', 'Nadiren kullanırım'],
  ['gurultu', 'Müzik ve gürültü', 'Ortak alanda kulaklık', 'Gündüz düşük ses', 'Önceden anlaşarak esnek'],
  ['iletisim', 'Sorun çıktığında iletişim', 'Yüz yüze konuşalım', 'Önce mesajlaşalım', 'Düzenli ev toplantısı yapalım'],
].map(([id, baslik, ...secenekler]) => ({ id, baslik, secenekler }));
export const onemler = ['Az', 'Orta', 'Çok', 'Kesin kural'];
// Seçenek sırası paylaşım kodunun parçası olduğu için değişmez; kısmi uyum bilgisi ayrı tutulur.
// esnek: "birlikte belirleyelim" türü cevap, her tercihle konuşularak uzlaşabilir.
// sirali: seçenekler bir ölçek; komşu seçenekler yakın sayılır.
const kismi = {
  uyku: { esnek: 2 }, sessizlik: { esnek: 2 }, temizlik: { sirali: true }, misafir: { esnek: 1 },
  sigara: { sirali: true }, hayvan: { esnek: 1 }, ders: { esnek: 2 }, alisveris: { sirali: true },
  butce: { sirali: true }, isitma: { esnek: 2 }, mutfak: { sirali: true }, gurultu: { esnek: 2 },
};
export function soruPuani(id, x, y) {
  if (x === y) return 1;
  const { esnek, sirali } = kismi[id] ?? {};
  return x === esnek || y === esnek || (sirali && Math.abs(x - y) === 1) ? 0.5 : 0;
}

function gecerli(cevaplar) {
  return cevaplar && sorular.every(({ id, secenekler }) => {
    const { secim, onem } = cevaplar[id] ?? {};
    return Number.isInteger(secim) && secim >= 0 && secim < secenekler.length &&
      Number.isInteger(onem) && onem >= 0 && onem < onemler.length;
  });
}

export function cevapKodla(cevaplar) {
  if (!gecerli(cevaplar)) throw new Error('Bütün soruları yanıtlayın.');
  const veri = sorular.map(({ id }) => (cevaplar[id].secim * 4 + cevaplar[id].onem).toString(16)).join('');
  return `OER1-${veri}-${saglama(veri)}`;
}

function saglama(veri) {
  return [...veri].reduce((a, hane) => (a * 31 + parseInt(hane, 16)) % 65521, 0).toString(16).padStart(4, '0');
}

export function cevapCoz(kod) {
  if (typeof kod !== 'string' || kod.length !== 25) return null;
  const eslesme = /^OER1-([0-9a-f]{15})-([0-9a-f]{4})$/.exec(kod);
  if (!eslesme || saglama(eslesme[1]) !== eslesme[2]) return null;
  const cevaplar = Object.fromEntries(sorular.map(({ id }, i) => {
    const deger = parseInt(eslesme[1][i], 16);
    return [id, { secim: Math.floor(deger / 4), onem: deger % 4 }];
  }));
  return gecerli(cevaplar) ? cevaplar : null;
}

export function uyumKarsilastir(a, b) {
  if (!gecerli(a) || !gecerli(b)) throw new Error('Karşılaştırma için iki tam anket gerekir.');
  const maddeler = sorular.map(({ id, baslik, secenekler }) => ({
    id, baslik, a: secenekler[a[id].secim], b: secenekler[b[id].secim],
    puan: soruPuani(id, a[id].secim, b[id].secim), onem: Math.max(a[id].onem, b[id].onem),
  })).map(m => ({ ...m, uyum: m.puan === 1, yakin: m.puan === 0.5 }));
  const tamUyumlar = maddeler.filter(m => m.uyum);
  // Önce kesin çatışmalar, sonra yakın tercihler; her grup kendi içinde önem sırasıyla.
  const konusulacaklar = maddeler.filter(m => !m.uyum).sort((a, b) => a.puan - b.puan || b.onem - a.onem);
  const agirlik = m => [1, 2, 3, 5][m.onem];
  const toplam = maddeler.reduce((t, m) => t + agirlik(m), 0);
  return { yuzde: Math.round(100 * maddeler.reduce((t, m) => t + m.puan * agirlik(m), 0) / toplam),
    tamUyumlar, konusulacaklar, kesinKuralCatismalari: konusulacaklar.filter(m => m.onem === 3 && m.puan === 0) };
}

export function evAnlasmasi(a, b, adlar = []) {
  const { tamUyumlar, konusulacaklar } = uyumKarsilastir(a, b);
  const ad = i => String(adlar[i] || `Ev arkadaşı ${i + 1}`).replace(/[\r\n]/g, ' ');
  return ['# Ev anlaşması taslağı', '', `${ad(0)} · ${ad(1)}`, 'Tarih: __________', '',
    '## Temizlik takvimi', '- Görev, sorumlu, gün: __________', '',
    '## Sessiz saatler', '- Hafta içi / hafta sonu: __________', '',
    '## Misafir kuralı', '- Haber verme süresi, gece kalma ve onay: __________', '',
    '## Ortak giderler', '- Kira, faturalar, sarf malzemeleri ve ödeme günü: __________', '',
    '## Anlaşmazlık olursa', '- İlk görüşme ve tekrar değerlendirme tarihi: __________', '',
    '## Ortak tercihler', ...tamUyumlar.map(m => `- ${m.baslik}: ${m.a}`), '',
    '## Karar bekleyen konular', ...konusulacaklar.map(m => `- ${m.baslik} (${m.a} / ${m.b}): __________`), '',
  ].join('\n');
}
