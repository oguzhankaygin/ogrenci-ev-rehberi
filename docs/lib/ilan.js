import { kurus } from './gider.js';

const miktar = String.raw`\d{1,3}(?:\.\d{3}){1,4}(?:,\d{1,2})?|\d{1,12}(?:[,.]\d{1,2})?`;
const fiyat = String.raw`(?:${miktar})[ \t]{0,4}(?:bin(?:[ \t]{0,4}(?:tl|₺|lira))?|tl|₺|lira)(?![\p{L}\d])`;
const ayir = String.raw`[ \t:=-]{0,8}`;
const paraAl = (etiket, birim = 'tl|₺|lira') => [
  String.raw`(?:${etiket})${ayir}((?:${miktar})(?:[ \t]{0,4}(?:bin[ \t]{0,4})?(?:${birim})|[ \t]{0,4}bin)?)(?![\d.,]\d|\d)`,
  String.raw`(${fiyat})${ayir}(?:${etiket})(?!\p{L})`,
];
const kurallar = {
  kira: paraAl('(?:aylık[ \\t]{1,3})?kira(?:sı| bedeli)?'),
  depozito: [...paraAl('depozito|güvence bedeli', 'kira(?: bedeli)?|tl|₺|lira'),
    String.raw`(\d{1,4}[ \t]{1,4}kira(?: bedeli)?)[ \t]{1,4}(?:depozito|güvence bedeli)`,
    String.raw`(?:depozito|güvence bedeli)[ \t]{1,4}(?:yok|istenmiyor)`],
  aidat: [...paraAl('aidat(?:ı)?'), String.raw`aidat[ \t]{1,4}(?:yok|dahil|kiraya dahil)`],
  faturalar: [String.raw`fatura(?:lar)?${ayir}(?:kiraya[ \t]{1,4})?(?:dahil değil|hariç|dahil|ayrı)`,
    String.raw`(?:elektrik|su|doğalgaz|internet)(?:[ \t]{0,2}[,+/][ \t]{0,2}(?:elektrik|su|doğalgaz|internet)){0,3}[ \t]{1,4}(?:dahil değil|hariç|dahil|ayrı)`],
  oda: [String.raw`\d{1,2}[ \t]{0,3}\+[ \t]{0,3}\d{1,2}`, 'stüdyo'],
  esya: ['(?:yarı[ \\t]+)?eşyalı|eşyasız|mobilyalı|mobilyasız'],
  konum: [String.raw`[\p{L}'’-]{1,30}(?:[ \t][\p{L}'’-]{1,25}){0,2}[ \t](?:mahallesi|mah\.|semtinde|semt|merkezde)`,
    String.raw`(?:kampüs(?:e|üne)|üniversiteye|okula)[ \t]{1,4}(?:(?:yürüyerek[ \t]{1,4})?\d{1,3}[ \t]{0,3}(?:dk\.?|dakika)|yürüme mesafesinde|yakın)`,
    String.raw`yürüme mesafesi(?:nde)?|\d{1,3}[ \t]{0,3}(?:dk|dakika)`],
  kisi: [String.raw`(?:\d{1,2}|bir|iki|üç|dört)[ \t]{1,4}(?:kişilik|kişi(?:[ \t]{1,4}(?:kalıyor|aranıyor))?|(?:kadın[ \t]|erkek[ \t]|öğrenci[ \t])?ev arkadaşı)`, 'ev arkadaşı aranıyor'],
  cinsiyet: [String.raw`(?:sadece|yalnızca|tercihen)[ \t]{1,4}(?:kadın|erkek|kız|bay|bayan)(?:[ \t]öğrenci)?`,
    String.raw`(?:kadın|erkek|kız|bay|bayan)[ \t]{1,4}(?:ev arkadaşı(?:[ \t]aranıyor)?|öğrenci[ \t]aranıyor)|cinsiyet fark etmez`],
  sozlesme: [String.raw`(?:sözleşme|kontrat)(?:[ \t]{1,4}(?:yapılmayacak|yapılmıyor|yapılmaz|olmayacak|istemiyoruz|yok|var|yapılır|yapılacak|imzalanır|imzalanacak))?`, 'sözleşmesiz|kontratsız'],
  iletisim: [String.raw`(?:yalnızca|sadece)[ \t]{1,4}(?:mesaj(?:la)?|whatsapp|dm)(?:[ \t]ile)?|whatsapp|telegram|telefon|mesaj(?:la)?|e-posta|sms|dm|\b05\d{2}[ \t-]?\d{3}[ \t-]?\d{2}[ \t-]?\d{2}\b`],
  musaitlik: [String.raw`(?:\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?|\d{1,2}[ \t](?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)(?:[ \t]\d{4})?)(?:[’'\p{L}]{0,5}[ \t](?:itibaren|müsait|boş))?|hemen[ \t](?:müsait|taşınılabilir)|(?:şu an[ \t])?boş(?:[ \t]durumda)?`],
};
export const alanBilgileri = {
  kira: ['Aylık kira', 'Aylık kira kaç TL?'],
  depozito: ['Depozito', 'Depozito kaç TL veya kaç aylık kira?'],
  aidat: ['Aidat', 'Aylık aidat ne kadar ve neleri kapsıyor?'],
  faturalar: ['Faturalar', 'Hangi faturalar kiraya dahil, hangileri ayrı ödeniyor?'],
  oda: ['Oda düzeni', 'Evin oda düzeni nedir?'],
  esya: ['Eşya durumu', 'Ev eşyalı mı, hangi eşyalar kalacak?'],
  konum: ['Konum', 'Mahalle neresi ve kampüse ulaşım kaç dakika sürüyor?'],
  kisi: ['Kişi sayısı', 'Evde kaç kişi kalacak ve kaç ev arkadaşı aranıyor?'],
  cinsiyet: ['Cinsiyet tercihi', 'Ev arkadaşı için ilanda belirtilmemiş bir cinsiyet tercihi var mı?'],
  sozlesme: ['Sözleşme', 'Yazılı kira sözleşmesi yapılacak mı?'],
  iletisim: ['İletişim', 'Evi görmek için hangi kanaldan iletişim kurabiliriz?'],
  musaitlik: ['Müsaitlik', 'Taşınmak için en erken tarih nedir?'],
};

function desen(ifade) {
  return new RegExp(`(?<![\\p{L}\\d])(?:${ifade})(?![\\p{L}\\d])`, 'gu');
}
const tekFiyatDeseni = desen(fiyat);
const baskaGider = /(?:depozito|güvence bedeli|aidat(?:ı)?|fatura(?:lar)?|kapora|komisyon)(?:[ \t:=-]{0,8})$/u;
const alanDesenleri = Object.fromEntries(Object.entries(kurallar).map(([id, liste]) => [id, liste.map(desen)]));

function* adaylar(metin, kucuk, desenler) {
  for (const ifade of desenler) {
    ifade.lastIndex = 0;
    const eslesme = ifade.exec(kucuk);
    ifade.lastIndex = 0;
    if (eslesme) yield { kanit: metin.slice(eslesme.index, eslesme.index + eslesme[0].length), parca: eslesme[1] ?? eslesme[0] };
  }
}

export function tutarTL(metin) {
  const ham = metin.toLocaleLowerCase('tr').trim();
  const deger = ham.replace(/[ \t]*(?:tl|₺|lira|kira(?: bedeli)?)$/, '').trim();
  if (deger.endsWith('bin')) {
    const miktar = kurus(deger.slice(0, -3).trim()) * 1000;
    if (!Number.isSafeInteger(miktar)) throw new Error('Tutar çok büyük.');
    return miktar / 100;
  }
  return kurus(deger) / 100;
}

export function ilanCozumle(metin) {
  const kaynak = metin.slice(0, 100_000);
  const kucuk = kaynak.toLocaleLowerCase('tr');
  const alanlar = {};
  for (const [id, desenler] of Object.entries(alanDesenleri)) {
    for (const { kanit, parca } of adaylar(kaynak, kucuk, desenler)) {
      if (id === 'kira' && /depozito|güvence/.test(kanit.toLocaleLowerCase('tr'))) continue;
      if (['kira', 'depozito', 'aidat'].includes(id) && /^\d/.test(parca)) {
        const birim = parca.endsWith('kira') || parca.endsWith('kira bedeli') ? 'kira' : 'TL';
        try {
          alanlar[id] = { deger: tutarTL(parca), birim, kanit };
        } catch {
          continue;
        }
      } else {
        alanlar[id] = { deger: kanit, kanit };
      }
      break;
    }
  }
  if (!alanlar.kira) {
    const satir = new RegExp(String.raw`^[ \t]{0,8}(${fiyat})(?=[ \t]{0,4}(?:\/[ \t]{0,3}ay|aylık)?[ \t]{0,4}[.!]?[ \t]{0,4}$)`, 'gmu');
    for (const { kanit, parca } of adaylar(kaynak, kucuk, [satir])) {
      try { alanlar.kira = { deger: tutarTL(parca), birim: 'TL', kanit: kanit.trim() }; } catch { /* Geçersiz tutar. */ }
    }
  }
  if (!alanlar.kira) {
    let tekFiyat;
    for (const eslesme of kucuk.matchAll(tekFiyatDeseni)) {
      const bas = eslesme.index;
      const son = bas + eslesme[0].length;
      if (baskaGider.test(kucuk.slice(Math.max(0, bas - 32), bas)) ||
        /^[ \t:=-]{0,8}(?:depozito|güvence bedeli|aidat|fatura|kapora|komisyon)/u.test(kucuk.slice(son, son + 32))) continue;
      if (tekFiyat) { tekFiyat = undefined; break; }
      tekFiyat = { parca: eslesme[0], kanit: kaynak.slice(bas, son) };
    }
    if (tekFiyat) {
      try { alanlar.kira = { deger: tutarTL(tekFiyat.parca), birim: 'TL', kanit: tekFiyat.kanit }; } catch { /* Geçersiz tutar. */ }
    }
  }
  return alanlar;
}

export function eksikBilgiler(alanlar) {
  return Object.entries(alanBilgileri).filter(([id]) => !alanlar[id]).map(([, [, soru]]) => soru);
}

const odeme = String.raw`(?:kapora(?:yı)?|ön ödeme(?:yi)?|[iı]ban(?:'?[aı]?)?)`;
const once = String.raw`(?:evi görmeden(?: önce)?|görmeden|gezmeden|ziyaretten önce|gösterimden önce)`;
const istek = String.raw`(?:gönder(?:in|meniz gerekiyor)?|yatır(?:ın|ınız|manız gerekiyor)?|havale(?: edin)?|eft(?: yapın)?|yolla(?:yın)?|öde(?:yin)?|yap(?:ın)?|ver(?:in)?|istiyorum|istiyoruz|istiyor|isteniyor|gerekli|şart|at(?:ın)?|talep ediyor(?:um|uz))`;
const kisa = String.raw`[^.!?;\r\n]{0,35}`;
const isaretler = [
  ['erken-odeme', 'yüksek', 'Evi görmeden ödeme veya IBAN talebi var.', [
    String.raw`${once}${kisa}${odeme}[ \t]{0,3}${istek}`,
    String.raw`${odeme}[ \t]{1,3}${istek}[ \t,:]{1,4}${once}`,
    String.raw`(?:önce|hemen|şimdi)[ \t]{1,3}${odeme}[ \t]{1,3}${istek}`,
    String.raw`${odeme}(?:(?!gördükten|gezdikten|sonra)[^.!?;\r\n]){0,35}(?:yatır(?:ın|ınız)|havale edin|eft yapın|gönderin)`]],
  ['uzaktan-anahtar', 'yüksek', 'Uzaktan işlem veya kargoyla anahtar gönderimi belirtiliyor.', [
    String.raw`yurt[ \t]{0,2}dışındayım|yurt[ \t]{0,2}dışındayız|anahtar(?:ı|ları)?[ \t]{1,3}(?:kargoyla|kargo ile)[ \t]{1,3}gönder(?:irim|iriz|ecek|iyorum|iyoruz|eceğim|eceğiz|ilir)|(?:kargoyla|kargo ile)[ \t]{1,3}anahtar[\p{L}]{0,4}[ \t]{1,3}gönder(?:irim|iriz|ecek|iyorum|iyoruz|eceğim|eceğiz|ilir)`]],
  ['acele', 'orta', 'İlanda hızlı karar vermeniz isteniyor.', ['bugün karar(?: ver(?:in|melisin)?)?|çok soran var|hemen karar ver(?:in)?|son şans|bu akşama kadar karar']],
  ['belge', 'yüksek', 'Kimlik veya öğrenci belgesi görseli isteniyor.', [
    String.raw`(?:kimlik(?: kartı| belgesi)?|öğrenci belgesi)(?:nizin|nin|nın|inizin)?[ \t]{1,3}(?:fotoğraf|resm|görsel|fotokopi)[\p{L}]{0,8}(?:[ \t]{1,3}(?:da|de))?[ \t]{1,3}(?:${istek}|istenir)`]],
  ['sadece-mesaj', 'bilgi', 'İletişim yalnızca yazılı kanalla sınırlı.', [
    String.raw`(?:sadece|yalnızca)[ \t]{1,3}(?:mesaj(?:la)?|yazılı iletişim|whatsapp|dm)(?![ \t]{1,4}(?:kiralanmaz|değil))|telefon(?: numarası| numaramı)?[ \t]{1,3}(?:vermiyorum|verilmez|vermiyoruz|yok)|aramayın[ ,]{1,3}mesaj`]],
  ['sozlesme-yok', 'orta', 'Yazılı sözleşme yapılmayacağı belirtiliyor.', [
    String.raw`(?:sözleşme|kontrat)[ \t]{1,3}(?:yok|yapılmayacak|yapılmıyor|yapılmaz|yapmayız|yapmayacağım|olmayacak)|(?:sözleşmesiz|kontratsız)`]],
].map(([kod, siddet, aciklama, ifadeler]) => ({ kod, siddet, aciklama, desenler: ifadeler.map(desen) }));

export function dikkatIsaretleri(metin, alanlar = ilanCozumle(metin), { bolgeOrtalamasiTL } = {}) {
  const sonuc = [];
  const kaynak = metin.slice(0, 100_000);
  const kucuk = kaynak.toLocaleLowerCase('tr');
  for (const { kod, siddet, aciklama, desenler } of isaretler) {
    const aday = adaylar(kaynak, kucuk, desenler).next().value;
    if (aday) sonuc.push({ kod, siddet, aciklama, kanit: aday.kanit });
  }
  const { kira, depozito } = alanlar;
  const depozitoAsiyor = depozito?.birim === 'kira'
    ? depozito.deger > 3
    : kira?.deger > 0 && depozito?.deger > 0 && Math.round(depozito.deger * 100) > 3 * Math.round(kira.deger * 100);
  if (depozitoAsiyor) {
    sonuc.push({ kod: 'depozito-siniri', siddet: 'yüksek', aciklama: 'Belirtilen depozito üç aylık kira tutarını aşıyor (TBK m. 342).', kanit: depozito.kanit });
  }
  let ortalama = 0;
  try { ortalama = tutarTL(String(bolgeOrtalamasiTL ?? '')); } catch { /* Ortalama isteğe bağlı. */ }
  // Kişi başı/oda kirası, bütün evin bölge ortalamasıyla karşılaştırılamaz.
  const kisiBasi = /kişi başı|kişi başına|oda kirası|odası? \d/u.test(kucuk);
  if (ortalama > 0 && !kisiBasi && kira?.deger > 0 && 5 * Math.round(kira.deger * 100) <= 3 * Math.round(ortalama * 100)) {
    sonuc.push({ kod: 'dusuk-kira', siddet: 'orta', aciklama: 'Kira, girdiğiniz bölge ortalamasının en az %40 altında.', kanit: kira.kanit });
  }
  return sonuc;
}
