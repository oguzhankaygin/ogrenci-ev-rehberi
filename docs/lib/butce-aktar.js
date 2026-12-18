// Gerçek maliyet sonucundaki bir evi Kampüs Cebim'e aylık gider olarak aktarır.
// Bağlantıya yalnızca kalem adları ve kişi başı tutarlar girer; ilan metni ve ev adı girmez.
export const KAMPUS_CEBIM = 'https://oguzhankaygin.github.io/kampus-cebim/';

export function butceKalemleri(s) {
  const { kira, aidat, faturalar, tekSeferlikler, ulasim } = s.kalemler;
  const kalemler = [['Barınma (Öğrenci Ev Rehberi)', Math.round((kira + aidat + faturalar + tekSeferlikler) / 100), 'Barınma']];
  const ulasimTL = Math.round(ulasim / 100);
  if (ulasimTL > 0) kalemler.push(['Ulaşım (Öğrenci Ev Rehberi)', ulasimTL, 'Ulaşım']);
  return kalemler.filter(([, tutar]) => tutar > 0);
}

export function kampusCebimBaglantisi(s) {
  const kalemler = butceKalemleri(s);
  if (!kalemler.length) return null;
  const p = new URLSearchParams();
  for (const [ad, tutar, kategori] of kalemler) {
    p.append('ad', ad);
    p.append('tutar', String(tutar));
    p.append('kategori', kategori);
  }
  return `${KAMPUS_CEBIM}#?gider=1&${p}`;
}
