// Para işlemlerini tam sayı kuruş üzerinden yap.
export function kurus(deger) {
  let metin = String(deger ?? '').trim();
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(metin)) metin = metin.replaceAll('.', '');
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(metin)) throw new Error('Geçerli bir tutar girin.');
  const [tam, kesir = ''] = metin.split(/[,.]/);
  const sonuc = Number(tam) * 100 + Number(kesir.padEnd(2, '0'));
  if (!Number.isSafeInteger(sonuc)) throw new Error('Tutar çok büyük.');
  return sonuc;
}

function dagit(toplam, agirliklar) {
  const toplamAgirlik = agirliklar.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(toplamAgirlik) || toplamAgirlik <= 0) throw new Error('Pay ağırlıkları geçersiz.');
  const payda = BigInt(toplamAgirlik);
  const paylar = agirliklar.map((agirlik, i) => {
    const pay = BigInt(toplam) * BigInt(agirlik);
    return { i, tutar: Number(pay / payda), artik: pay % payda };
  });
  let kalan = toplam - paylar.reduce((a, b) => a + b.tutar, 0);
  for (const pay of [...paylar].sort((a, b) => a.artik === b.artik ? a.i - b.i : a.artik > b.artik ? -1 : 1)) {
    if (kalan-- <= 0) break;
    pay.tutar++;
  }
  return paylar.map(pay => pay.tutar);
}

export function kiraPaylas({ kira, faturalar = [], kisiler, yontem = 'esit' }) {
  if (!kisiler.length || kisiler.some(k => !k.ad?.trim()) || new Set(kisiler.map(k => k.ad.trim())).size !== kisiler.length) {
    throw new Error('Her kişi için farklı bir ad girin.');
  }
  if (!['esit', 'oda', 'oran'].includes(yontem)) throw new Error('Paylaşım yöntemi geçersiz.');
  const toplamKurus = [kira, ...faturalar].reduce((toplam, tutar) => toplam + kurus(tutar), 0);
  if (!Number.isSafeInteger(toplamKurus)) throw new Error('Toplam tutar çok büyük.');
  const agirliklar = kisiler.map(k => yontem === 'esit' ? 1 : kurus(yontem === 'oda' ? k.odaM2 : k.oran));
  if (agirliklar.some(a => a <= 0)) throw new Error('Oda alanı ve oran sıfırdan büyük olmalı.');
  const paylar = dagit(toplamKurus, agirliklar);
  return { toplamKurus, paylar: kisiler.map(({ ad }, i) => ({ ad: ad.trim(), kurus: paylar[i], tutar: paylar[i] / 100 })) };
}

export function borcDengele(harcamalar) {
  const bakiye = new Map();
  let toplam = 0;
  const degistir = (ad, fark) => bakiye.set(ad, (bakiye.get(ad) ?? 0) + fark);
  for (const { odeyen, tutar, paylasanlar } of harcamalar) {
    const kisiler = [...new Set(paylasanlar.map(ad => ad.trim()))];
    if (!odeyen?.trim() || !kisiler.length || kisiler.includes('')) throw new Error('Ödeyeni ve gideri paylaşan kişileri seçin.');
    const miktar = kurus(tutar);
    toplam += miktar;
    if (!Number.isSafeInteger(toplam)) throw new Error('Harcama toplamı çok büyük.');
    degistir(odeyen.trim(), miktar);
    dagit(miktar, kisiler.map(() => 1)).forEach((pay, i) => degistir(kisiler[i], -pay));
  }
  const kalan = [...bakiye].filter(([, tutar]) => tutar !== 0);
  const borclular = kalan.filter(([, tutar]) => tutar < 0);
  const alacaklilar = kalan.filter(([, tutar]) => tutar > 0);
  if (!kalan.length) return [];
  // Bir tarafın her adımda kapanması n−1 üst sınırını sağlar.
  let enIyi = [];
  let i = 0;
  let j = 0;
  for (const sira of [borclular, alacaklilar]) sira.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const gonder = (kimden, kime, miktar) => ({ kimden, kime, kurus: miktar, tutar: miktar / 100 });
  const borc = borclular.map(([, miktar]) => -miktar);
  const alacak = alacaklilar.map(([, miktar]) => miktar);
  while (i < borc.length && j < alacak.length) {
    const miktar = Math.min(borc[i], alacak[j]);
    enIyi.push(gonder(borclular[i][0], alacaklilar[j][0], miktar));
    borc[i] -= miktar;
    alacak[j] -= miktar;
    if (!borc[i]) i++;
    if (!alacak[j]) j++;
  }

  // Diğer alacaklıları da deneyerek en kısa geçerli aktarım dizisini bul.
  const net = kalan.map(([, miktar]) => miktar);
  const yol = [];
  const altSinir = Math.max(borclular.length, alacaklilar.length);
  function ara() {
    if (enIyi.length === altSinir) return;
    const ilk = net.findIndex(miktar => miktar !== 0);
    if (ilk === -1) {
      enIyi = [...yol];
      return;
    }
    const negatif = net.filter(miktar => miktar < 0).length;
    const pozitif = net.filter(miktar => miktar > 0).length;
    if (yol.length + Math.max(negatif, pozitif) >= enIyi.length) return;
    const gorulen = new Set();
    for (let k = ilk + 1; k < net.length; k++) {
      if (Math.sign(net[ilk]) === Math.sign(net[k]) || !net[k] || gorulen.has(net[k])) continue;
      gorulen.add(net[k]);
      const miktar = Math.min(Math.abs(net[ilk]), Math.abs(net[k]));
      const [veren, alan] = net[ilk] < 0 ? [ilk, k] : [k, ilk];
      net[veren] += miktar;
      net[alan] -= miktar;
      yol.push(gonder(kalan[veren][0], kalan[alan][0], miktar));
      ara();
      yol.pop();
      net[veren] -= miktar;
      net[alan] += miktar;
    }
  }
  ara();
  return enIyi;
}
