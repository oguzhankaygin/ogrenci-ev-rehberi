import { kurus } from './gider.js';
import { ilanCozumle, tutarTL } from './ilan.js';

const faturaAdlari = ['elektrik', 'dogalgaz', 'su', 'internet'];
const dolu = deger => deger != null && String(deger).trim() !== '';
const sec = (deger, yedek) => dolu(deger) ? deger : yedek;
const komisyonEtiketi = String.raw`(?:komisyon(?:u)?|hizmet bedeli)`;
const komisyonTutari = String.raw`((?:\d{1,3}(?:\.\d{3}){1,4}(?:,\d{1,2})?|\d{1,12}(?:[.,]\d{1,2})?)[ \t]{0,4}(?:kira|tl|₺|lira))`;
const kdvIfadesi = String.raw`([ \t]{0,4}\+[ \t]{0,4}kdv)?`;
const ilanKomisyonu = new RegExp(String.raw`(?<!\p{L})${komisyonEtiketi}[ \t:=-]{1,8}${komisyonTutari}${kdvIfadesi}(?![\p{L}\d])`, 'u');
const komisyonYok = new RegExp(String.raw`(?<!\p{L})(?:sahibinden|${komisyonEtiketi}[ \t:=-]{1,8}yok)(?!\p{L})`, 'u');
const komisyonIfadesi = new RegExp(String.raw`^${komisyonTutari}${kdvIfadesi}$`, 'u');
const emlakIfadesi = /(?<!\p{L})(?:emlak(?:çı(?:sı|dan)?)?|komisyon(?:u)?)(?!\p{L})/u;
const yurumeIfadesi = /(?<!\p{L})(?:yürüme[ \t]{1,4}mesafesi(?:nde)?|yürüyerek[ \t]{1,4}\d{1,3}[ \t]{0,3}(?:dk|dakika)|kampüs(?:e|üne)[ \t]{1,4}\d{1,3}[ \t]{0,3}(?:dk\.?|dakika)[ \t]{1,4}yürüme)(?!\p{L})/u;

export function secenekOlustur({ ad, ilanMetni, kira, aidat, depozito, komisyon, faturalar = {},
  faturalarDahil, ulasim = {}, yuruyerek, kurulum, kisiSayisi, kalinacakAy } = {}) {
  const metin = (ilanMetni ?? '').slice(0, 100_000).toLocaleLowerCase('tr');
  const komisyonEslesmesi = ilanKomisyonu.exec(metin);
  const ilan = ilanCozumle(metin.replace(ilanKomisyonu, ''));
  const okunanKomisyon = komisyonYok.test(metin) ? 0 : komisyonEslesmesi
    ? komisyonEslesmesi[1] + (komisyonEslesmesi[2] ? ' + KDV' : '') : undefined;
  const dahilIfadesi = ilan.faturalar?.deger.toLocaleLowerCase('tr');
  const dahil = dahilIfadesi?.startsWith('fatura') && dahilIfadesi.endsWith('dahil')
    ? true : /(?:dahil değil|hariç|ayrı)$/.test(dahilIfadesi ?? '') ||
      /(?<!\p{L})faturalar?[ \t]{1,4}kiracıya[ \t]{1,4}ait(?:tir)?(?!\p{L})/u.test(metin) ? false : undefined;
  return {
    ad, ilanMetni, kira: sec(kira, ilan.kira?.deger),
    aidat: sec(aidat, ilan.aidat && (ilan.aidat.birim === 'TL' ? ilan.aidat.deger : 0)),
    depozito: sec(depozito, ilan.depozito && (
      ilan.depozito.birim === 'kira' ? `${ilan.depozito.deger} kira` :
        ilan.depozito.birim === 'TL' ? ilan.depozito.deger : 0)),
    komisyon: sec(komisyon, okunanKomisyon), faturalar: { ...faturalar }, faturalarDahil: faturalarDahil ?? dahil,
    ulasim: { ...ulasim }, yuruyerek: yuruyerek ?? (yurumeIfadesi.test(metin) || undefined),
    kurulum, kisiSayisi, kalinacakAy,
  };
}

function tamsayi(deger, ad, varsayilan, enAz = 1) {
  const sayi = Number(sec(deger, varsayilan));
  if (!Number.isSafeInteger(sayi) || sayi < enAz) throw new Error(`${ad} için en az ${enAz} olan bir tam sayı girin.`);
  return sayi;
}
function para(deger) {
  return dolu(deger) ? kurus(deger) : 0;
}
function topla(...kalemler) {
  const sonuc = kalemler.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(sonuc)) throw new Error('Toplam tutar çok büyük.');
  return sonuc;
}

export function aylikMaliyet(secenek) {
  const { ilanMetni, kira, aidat, depozito, komisyon, faturalar = {}, faturalarDahil, ulasim = {},
    yuruyerek, kurulum, kisiSayisi, kalinacakAy } = secenekOlustur(secenek);
  const kisi = tamsayi(kisiSayisi, 'Kişi sayısı', 1);
  const ay = tamsayi(kalinacakAy, 'Kalınacak ay', 0, 0);
  const kiraKurus = para(kira);
  const kiraKati = /^(\d{1,4}(?:[.,]\d{1,2})?)\s+kira$/u.exec(String(depozito ?? '').trim().toLocaleLowerCase('tr'));
  const depozitoKurus = kiraKati ? topla(Math.round(kiraKurus * tutarTL(kiraKati[0]))) : para(depozito);
  const komisyonParcalari = komisyonIfadesi.exec(String(komisyon ?? '').trim().toLocaleLowerCase('tr'));
  const komisyonTabani = komisyonParcalari
    ? tutarTL(komisyonParcalari[1]) * (komisyonParcalari[1].endsWith('kira') ? kiraKurus : 100)
    : para(komisyon);
  const kdvVar = Boolean(komisyonParcalari?.[2]);
  const komisyonKurus = topla(Math.round(komisyonTabani * (kdvVar ? 1.2 : 1)));
  const tekSeferlik = topla(komisyonKurus, para(kurulum));
  const gunlukTam = !yuruyerek && dolu(ulasim.gunluk_tl) && dolu(ulasim.gunSayisi);
  const gunluk = gunlukTam ? topla(para(ulasim.gunluk_tl) * tamsayi(ulasim.gunSayisi, 'Ulaşım günü', 0, 0)) : undefined;
  const kart = !yuruyerek && dolu(ulasim.aylikKart_tl) ? para(ulasim.aylikKart_tl) : undefined;
  const pay = tutar => Math.round(tutar / kisi);
  const kalemler = {
    kira: pay(kiraKurus), aidat: pay(para(aidat)),
    faturalar: faturalarDahil ? 0 : pay(topla(...faturaAdlari.map(ad => para(faturalar[ad])))),
    ulasim: kart === undefined ? gunluk ?? 0 : Math.min(kart, gunluk ?? kart),
    tekSeferlikler: Math.round(tekSeferlik / (ay || 12) / kisi),
  };
  const eksikler = [];
  for (const [ad, deger] of [['Kira', kira], ['Aidat', aidat]]) {
    if (!dolu(deger)) eksikler.push(`${ad} girilmedi.`);
  }
  if (!dolu(komisyon) && emlakIfadesi.test((ilanMetni ?? '').slice(0, 100_000).toLocaleLowerCase('tr'))) {
    eksikler.push('İlandaki komisyon tutarı okunamadı.');
  }
  const faturaEksik = !faturalarDahil && faturaAdlari.some(ad => !dolu(faturalar[ad]));
  const ulasimEksik = !yuruyerek && kart === undefined && gunluk === undefined;
  if (faturaEksik) {
    eksikler.push(faturaAdlari.every(ad => !dolu(faturalar[ad]))
      ? 'Fatura tahmini girilmedi.' : 'Bazı fatura tahminleri eksik.');
  }
  if (ulasimEksik) eksikler.push('Ulaşım için kart tutarı veya günlük tutar ve gün sayısı girilmedi.');
  if (!dolu(kisiSayisi)) eksikler.push('Kişi sayısı girilmedi. Hesapta 1 kişi kullanıldı.');
  return {
    kalemler, toplamKurus: topla(...Object.values(kalemler)), etiketKirasi: dolu(kira) ? kiraKurus : null,
    depozito: pay(depozitoKurus), depozitoNotu: dolu(depozito) ? 'Geri alınacak bağlanan para' : 'Depozito girilmedi.',
    komisyonKurus, komisyonNotu: kdvVar ? 'KDV %20 eklendi' : '',
    ulasimNotu: yuruyerek ? 'yürüyerek' : '',
    baslangicNakdi: pay(topla(kiraKurus, depozitoKurus, tekSeferlik)),
    kalinacakAy: ay || 12, sureNotu: ay ? '' : 'Kalınacak süre 12 ay varsayıldı.',
    faturaNotu: faturalarDahil ? 'dahil' : '', eksikler, faturaEksik, ulasimEksik,
    eksikKritik: faturaEksik || ulasimEksik,
  };
}

export function karsilastir(secenekler) {
  const liste = secenekler.map((secenek, i) => ({
    ad: secenek.ad?.trim() || `Seçenek ${i + 1}`, ...aylikMaliyet(secenek),
  })).sort((a, b) => a.toplamKurus - b.toplamKurus);
  const enUcuz = liste[0]?.toplamKurus;
  const enDusukKira = Math.min(...liste.map(s => s.etiketKirasi ?? Infinity));
  const siralamaAciklamalari = liste.flatMap(s => [
    s.faturaEksik && `${s.ad} için ${s.eksikler.includes('Fatura tahmini girilmedi.') ? 'fatura girilmedi' : 'bazı faturalar eksik'}; gerçek maliyet daha yüksek olabilir.`,
    s.ulasimEksik && `${s.ad} için ulaşım girilmedi; gerçek maliyet daha yüksek olabilir.`,
  ].filter(Boolean));
  return {
    siralamaKesin: siralamaAciklamalari.length === 0,
    siralamaAciklamalari,
    liste: liste.map(s => ({ ...s, farkKurus: s.toplamKurus - enUcuz })),
    etiketGercekFarkli: Number.isFinite(enDusukKira) &&
      !liste.some(s => s.etiketKirasi === enDusukKira && s.toplamKurus === enUcuz),
    eksikKalemler: liste.flatMap(s => s.eksikler.map(eksik => `${s.ad} · ${eksik}`)),
  };
}

const basliklar = ['Seçenek', 'Etiket kirası (TL)', 'Kira payı (TL)', 'Aidat payı (TL)', 'Fatura payı (TL)',
  'Ulaşım (TL)', 'Komisyon ve kurulum payı (TL)', 'Kalınacak ay', 'Aylık toplam (TL)',
  'En ucuza fark (TL)', 'İade edilecek depozito payı (TL)', 'Başlangıç nakdi (TL)'];
function ciktiSatirlari({ liste }) {
  const tl = miktar => miktar === null ? '' : (miktar / 100).toFixed(2);
  return [basliklar, ...liste.map(s => [s.ad, tl(s.etiketKirasi), tl(s.kalemler.kira), tl(s.kalemler.aidat),
    s.faturaNotu ? '0.00 (dahil)' : tl(s.kalemler.faturalar), tl(s.kalemler.ulasim), tl(s.kalemler.tekSeferlikler),
    s.kalinacakAy, tl(s.toplamKurus), tl(s.farkKurus), tl(s.depozito), tl(s.baslangicNakdi)])];
}

export function maliyetCsv(karsilastirma) {
  return ciktiSatirlari(karsilastirma).map(satir => satir.map(deger => {
    const metin = String(deger);
    const guvenli = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(metin) ? "'" + metin : metin;
    return '"' + guvenli.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
}

export function maliyetMarkdown(karsilastirma) {
  const [baslik, ...satirlar] = ciktiSatirlari(karsilastirma);
  const satir = degerler => '| ' + degerler.map(deger => String(deger).replace(/[\r\n]+/g, ' ')
    .replace(/[&<>"'\\|*_\x60\[\]~!]/g, karakter => `&#${karakter.charCodeAt(0)};`)).join(' | ') + ' |';
  return [satir(baslik), satir(baslik.map(() => '---')), ...satirlar.map(satir)].join('\n');
}
