import { secenekOlustur, karsilastir, maliyetCsv, maliyetMarkdown } from './lib/maliyet.js';
import { kampusCebimBaglantisi } from './lib/butce-aktar.js';
import { alanBilgileri, ilanCozumle, eksikBilgiler, dikkatIsaretleri, tutarTL } from './lib/ilan.js';
import { sorular, onemler, cevapKodla, cevapCoz, uyumKarsilastir, evAnlasmasi } from './lib/uyum.js';
import { kiraPaylas, borcDengele, kurus } from './lib/gider.js';
import { ilanIstemi, anlasmaIstemi, claudeYaniti, claudeBaglantisi } from './lib/claude.js';

const $ = id => document.getElementById(id);
const eleman = (etiket, metin = '') => {
  const oge = document.createElement(etiket);
  oge.textContent = metin;
  return oge;
};
const dugme = (metin, eylem) => {
  const oge = eleman('button', metin);
  oge.type = 'button';
  oge.addEventListener('click', eylem);
  return oge;
};
const durum = metin => { $('durum').textContent = metin; };
const anahtar = 'ogrenci-ev-rehberi';
const bosMaliyetSecenegi = () => ({ faturalar: {}, ulasim: {} });
const bosVeri = () => ({
  maliyetler: [bosMaliyetSecenegi(), bosMaliyetSecenegi()],
  metin: '', ortalama: '', kontrol: [], cevaplar: {}, tema: '',
  kira: '', yontem: 'esit', faturalar: [], kisiler: [{ ad: '' }, { ad: '' }], harcamalar: [],
});
function yukle() {
  try { return { ...bosVeri(), ...JSON.parse(localStorage.getItem(anahtar)) }; }
  catch { return bosVeri(); }
}
let veri = yukle();
function sakla() {
  try { localStorage.setItem(anahtar, JSON.stringify(veri)); }
  catch { durum('Tarayıcı depolaması kullanılamıyor. Değişiklikler bu sayfada geçerli.'); }
}

const para = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const tl = miktar => para.format(miktar);
const bolumler = ['ilan', 'uyum', 'gider', 'maliyet'];
function bolumAc(id, odakla = false) {
  for (const bolum of bolumler) $(bolum).hidden = bolum !== id;
  for (const bag of document.querySelectorAll('nav a')) {
    if (bag.hash === '#' + id) bag.setAttribute('aria-current', 'location');
    else bag.removeAttribute('aria-current');
  }
  if (odakla) $(id + '-baslik').focus();
}
function kodAyikla(deger) {
  const girdi = deger.trim();
  if (cevapCoz(girdi)) return girdi;
  try {
    const adres = new URL(girdi);
    const kod = new URLSearchParams(adres.hash.slice(1)).get('uyum') ?? adres.searchParams.get('uyum');
    return cevapCoz(kod) ? kod : '';
  } catch { return ''; }
}
function konumuAc(odakla = false) {
  const adres = new URL(location.href);
  // Yalnızca "#?uyum=" paylaşım kodudur; "#uyum" bölüm bağlantısıdır.
  const kod = adres.hash.startsWith('#?')
    ? new URLSearchParams(adres.hash.slice(2)).get('uyum') : adres.searchParams.get('uyum');
  if (kod !== null) {
    $('karsi-kod').value = cevapCoz(kod) ? kod : '';
    adres.searchParams.delete('uyum');
    adres.hash = 'uyum';
    history.replaceState(null, '', adres);
    bolumAc('uyum', odakla);
    durum($('karsi-kod').value ? 'Karşı tarafın kodu dolduruldu.' : 'Bağlantıdaki uyum kodu geçersiz.');
    return;
  }
  const id = adres.hash.slice(1);
  if (bolumler.includes(id)) bolumAc(id, odakla);
  else if (id !== 'icerik') bolumAc('ilan');
}
for (const bag of document.querySelectorAll('nav a')) bag.addEventListener('click', () => {
  // Aynı bağlantıya tekrar basıldığında da başlığı odakla.
  if (location.hash === bag.hash) bolumAc(bag.hash.slice(1), true);
});
window.addEventListener('hashchange', () => konumuAc(true));

let oncekiOdak;
function elleGoster(metin) {
  oncekiOdak = document.activeElement;
  $('kopya-alani').hidden = false;
  $('elle-kopya').value = metin;
  $('elle-kopya').focus();
  $('elle-kopya').select();
}
$('kopya-kapat').addEventListener('click', () => {
  $('kopya-alani').hidden = true;
  $('elle-kopya').value = '';
  if (oncekiOdak?.isConnected) oncekiOdak.focus();
});
async function kopyala(metin, mesaj = 'Kopyalandı.') {
  try { await navigator.clipboard.writeText(metin); durum(mesaj); }
  catch { elleGoster(metin); durum('Metin seçildi. Elle kopyalayabilirsin.'); }
}
function indir(ad, metin, tur) {
  const adres = URL.createObjectURL(new Blob([metin], { type: tur }));
  const bag = eleman('a');
  bag.href = adres;
  bag.download = ad;
  document.body.append(bag);
  bag.click();
  bag.remove();
  setTimeout(() => URL.revokeObjectURL(adres), 1000);
}
function liste(maddeler) {
  const sonuc = eleman('ul');
  sonuc.append(...maddeler.map(m => eleman('li', m)));
  return sonuc;
}
function tablo(basliklar, satirlar) {
  const oge = eleman('table');
  const bas = oge.createTHead().insertRow();
  for (const baslik of basliklar) {
    const hucre = eleman('th', baslik);
    hucre.scope = 'col';
    bas.append(hucre);
  }
  const govde = oge.createTBody();
  for (const satir of satirlar) {
    const sira = govde.insertRow();
    for (const deger of satir) sira.insertCell().textContent = deger;
  }
  return oge;
}

const ornekler = {
  sade: 'Elazığ, Üniversite Mahallesi. Kampüse yürüyerek 8 dakika. Eşyalı 2+1. Kira 8.500 TL, depozito 1 kira, aidat 450 TL. Faturalar hariç. 2 kişi kalıyor. 15 Eylül itibaren müsait. Sözleşme yapılır, evi gezebilirsiniz. Randevu için mesaj yazabilirsiniz.',
  isaretli: 'Kampüse 5 dk. Stüdyo, kira 4 bin TL, depozito 4 kira. Yurt dışındayım, anahtarı kargoyla gönderirim. Evi görmeden kapora gönderin. Bugün karar verin, çok soran var. Kimlik fotoğrafı gönderin. Sadece WhatsApp. Sözleşme yapılmayacak.',
};
const kutular = [...$('kontrol-listesi').querySelectorAll('input')];
function ilanSonucunuGizle() {
  for (const id of ['ilan-sonuc', 'ilan-claude']) { $(id).hidden = true; $(id).replaceChildren(); }
}
for (const [id, alan] of [['ilan-metin', 'metin'], ['ortalama', 'ortalama']]) {
  $(id).addEventListener('input', () => { veri[alan] = $(id).value; ilanSonucunuGizle(); sakla(); });
}
for (const kutu of kutular) kutu.addEventListener('change', () => {
  veri.kontrol = kutular.map(k => k.checked);
  sakla();
});
$('ornek-yukle').addEventListener('click', () => {
  $('ilan-metin').value = veri.metin = ornekler[$('ornek').value];
  ilanSonucunuGizle();
  sakla();
  $('ilan-metin').focus();
  durum('Temsilî ilan yüklendi.');
});

function claudeArayuzu(id, istem, tur, kaynak) {
  const panel = $(id);
  const not = eleman('p', 'İstem, Claude’da açtığında veya oraya yapıştırdığında Claude’a gider. İlk olarak istemi gözden geçirebilir ve kişisel bilgileri çıkarabilirsin.');
  const adres = claudeBaglantisi(istem);
  const ac = eleman('a', adres ? 'Claude’da aç' : 'Claude’u aç');
  ac.href = adres ?? 'https://claude.ai/new';
  ac.target = '_blank';
  ac.rel = 'noopener noreferrer';
  if (!adres) not.textContent += ' İstem bağlantı için uzun. Kopyalayıp Claude’a yapıştır.';
  const eylemler = eleman('div');
  eylemler.className = 'eylemler';
  eylemler.append(ac, dugme('İstemi kopyala', () => kopyala(istem)), dugme('İstemi göster', () => elleGoster(istem)));
  const etiket = eleman('label', 'Claude yanıtını yapıştır');
  etiket.htmlFor = id + '-yanit';
  const girdi = eleman('textarea');
  girdi.id = etiket.htmlFor;
  girdi.rows = 4;
  girdi.maxLength = 100000;
  const cikti = eleman('div');
  const isle = dugme('Yanıtı göster', () => {
    const yanit = claudeYaniti(girdi.value, kaynak);
    cikti.replaceChildren();
    if (!yanit || yanit.tur !== tur) { durum('Bu bölüm için uygun bir Claude yanıtı bulunamadı.'); return; }
    if (yanit.ozet) cikti.append(eleman('p', yanit.ozet));
    if (tur === 'ilan') {
      if (yanit.eksikler.length) cikti.append(eleman('h3', 'Sorular'), liste(yanit.eksikler));
      if (yanit.isaretler.length) cikti.append(eleman('h3', 'Dikkat işaretleri'), liste(yanit.isaretler.map(m => `${m.aciklama} «${m.alinti}»`)));
      if (yanit.mesaj) cikti.append(eleman('h3', 'İlan sahibine mesaj'), eleman('pre', yanit.mesaj), dugme('Mesajı kopyala', () => kopyala(yanit.mesaj)));
    } else {
      if (yanit.konular.length) cikti.append(eleman('h3', 'Konuşulacak konular'), liste(yanit.konular));
      if (yanit.taslak) cikti.append(eleman('pre', yanit.taslak), dugme('Taslağı kopyala', () => kopyala(yanit.taslak)));
    }
    durum(`Claude yanıtı gösterildi. Atlanan öğe sayısı ${yanit.atilan}.`);
  });
  panel.replaceChildren(eleman('h3', 'Claude ile incele'), not, eylemler, etiket, girdi, isle, cikti);
  panel.hidden = false;
}
$('ilan-form').addEventListener('submit', olay => {
  olay.preventDefault();
  const metin = veri.metin = $('ilan-metin').value;
  veri.ortalama = $('ortalama').value;
  if (!metin.trim()) { durum('İlan metnini girin.'); $('ilan-metin').focus(); return; }
  let ortalama;
  if (veri.ortalama.trim()) {
    try { ortalama = tutarTL(veri.ortalama); }
    catch { durum('Bölge ortalamasını TL cinsinden girin.'); $('ortalama').focus(); return; }
    if (ortalama <= 0) { durum('Bölge ortalaması sıfırdan büyük olmalı.'); $('ortalama').focus(); return; }
  }
  const alanlar = ilanCozumle(metin);
  const sorulacaklar = eksikBilgiler(alanlar);
  const isaretler = dikkatIsaretleri(metin, alanlar, { bolgeOrtalamasiTL: ortalama });
  const sonuc = $('ilan-sonuc');
  sonuc.replaceChildren(eleman('h3', 'İlandan çıkarılan bilgiler'), tablo(['Alan', 'Değer', 'İlandaki ifade'],
    Object.entries(alanBilgileri).map(([id, [ad]]) => {
      const a = alanlar[id];
      return [ad, !a ? 'Belirtilmemiş' : a.birim === 'TL' ? tl(a.deger) : a.birim ? `${a.deger} ${a.birim}` : a.deger, a?.kanit ?? '—'];
    })), eleman('h3', 'Dikkat işaretleri'));
  if (isaretler.length) {
    const ogeler = eleman('ul');
    for (const m of isaretler) {
      const oge = eleman('li');
      const seviye = eleman('span', ({ 'yüksek': 'Yüksek', orta: 'Orta', bilgi: 'Bilgi' })[m.siddet]);
      seviye.className = 'seviye';
      oge.append(seviye, eleman('span', ` · ${m.aciklama} «${m.kanit}»`));
      ogeler.append(oge);
    }
    sonuc.append(ogeler);
  } else sonuc.append(eleman('p', 'Aranan dikkat işaretlerine rastlanmadı. Evi görmeden karar verme.'));
  sonuc.append(eleman('h3', 'İlan sahibine sorulacaklar'));
  if (sorulacaklar.length) sonuc.append(liste(sorulacaklar), dugme('Soruları kopyala', () => kopyala(sorulacaklar.join('\n'))));
  else sonuc.append(eleman('p', 'Kontrol edilen bütün başlıklarda bilgi bulundu.'));
  const eylemler = eleman('div');
  eylemler.className = 'eylemler';
  eylemler.append(dugme('Bu ilanı maliyet karşılaştırmasına ekle', () => maliyeteIlanEkle(metin)));
  sonuc.append(eylemler);
  sonuc.hidden = false;
  claudeArayuzu('ilan-claude', ilanIstemi(metin, { alanlar, sorulacaklar, isaretler }), 'ilan', metin);
  sakla();
  durum(`İlan incelendi. ${isaretler.length} dikkat işareti ve ${sorulacaklar.length} soru bulundu.`);
});

function secenek(deger, metin) {
  const oge = eleman('option', metin);
  oge.value = deger;
  return oge;
}
function anketAlani(id, ad, secenekler, deger) {
  const etiket = eleman('label', ad);
  etiket.htmlFor = id;
  const sec = eleman('select');
  sec.id = id;
  sec.required = true;
  sec.append(secenek('', 'Seçin'), ...secenekler.map((metin, i) => secenek(i, metin)));
  sec.value = deger ?? '';
  return [etiket, sec];
}
function uyumSonucunuGizle() {
  for (const id of ['uyum-sonuc', 'uyum-claude']) { $(id).hidden = true; $(id).replaceChildren(); }
  $('yazdirma').replaceChildren();
}
function anketCiz() {
  $('sorular').replaceChildren(...sorular.map(({ id, baslik, secenekler }) => {
    const grup = eleman('fieldset');
    const [tercihEtiket, tercih] = anketAlani(`secim-${id}`, 'Tercihim', secenekler, veri.cevaplar[id]?.secim);
    const [onemEtiket, onem] = anketAlani(`onem-${id}`, 'Benim için önemi', onemler, veri.cevaplar[id]?.onem);
    grup.append(eleman('legend', baslik), tercihEtiket, tercih, onemEtiket, onem);
    grup.addEventListener('change', () => {
      veri.cevaplar[id] = {
        secim: tercih.value === '' ? null : Number(tercih.value),
        onem: onem.value === '' ? null : Number(onem.value),
      };
      uyumSonucunuGizle();
      sakla();
    });
    return grup;
  }));
}
$('karsi-kod').addEventListener('input', uyumSonucunuGizle);
$('paylas').addEventListener('click', async () => {
  const eksik = $('sorular').querySelector('select:invalid');
  if (eksik) { eksik.reportValidity(); return; }
  const kod = cevapKodla(veri.cevaplar);
  const adres = new URL(location.pathname, location.origin);
  adres.hash = '?uyum=' + kod;
  if (navigator.share) {
    try { await navigator.share({ title: 'Öğrenci Ev Rehberi', url: adres.href }); durum('Uyum bağlantısı paylaşıldı.'); return; }
    catch (hata) { if (hata.name === 'AbortError') return; }
  }
  await kopyala(adres.href, 'Uyum bağlantısı kopyalandı.');
});
function anlasmaYazdir(taslak) {
  const icerik = taslak.split('\n').filter(Boolean).map(satir => {
    if (satir.startsWith('## ')) return eleman('h2', satir.slice(3));
    if (satir.startsWith('# ')) return eleman('h1', satir.slice(2));
    return eleman('p', satir);
  });
  $('yazdirma').replaceChildren(...icerik);
  document.body.classList.add('yazdir-ev');
  window.print();
  document.body.classList.remove('yazdir-ev');
}
window.addEventListener('afterprint', () => document.body.classList.remove('yazdir-ev'));
$('uyum-form').addEventListener('submit', olay => {
  olay.preventDefault();
  const karsi = cevapCoz(kodAyikla($('karsi-kod').value));
  if (!karsi) { durum('Geçerli bir uyum kodu veya paylaşım bağlantısı girin.'); $('karsi-kod').focus(); return; }
  const deger = uyumKarsilastir(veri.cevaplar, karsi);
  const sonuc = $('uyum-sonuc');
  const fark = m => `${m.baslik} · Sen: ${m.a} · Karşı taraf: ${m.b} · ${onemler[m.onem]}${m.yakin ? ' · Yakın tercih' : ''}`;
  sonuc.replaceChildren(eleman('h3', `Ağırlıklı uyum %${deger.yuzde}`));
  if (deger.kesinKuralCatismalari.length) {
    const baslik = eleman('h3', 'Kesin kural çatışmaları');
    baslik.className = 'seviye';
    sonuc.append(baslik, liste(deger.kesinKuralCatismalari.map(fark)));
  }
  sonuc.append(eleman('h3', 'Konuşulacak tercihler'), deger.konusulacaklar.length ? liste(deger.konusulacaklar.map(fark)) : eleman('p', 'Farklı tercih bulunmadı.'),
    eleman('h3', 'Ortak tercihler'), deger.tamUyumlar.length ? liste(deger.tamUyumlar.map(m => `${m.baslik} · ${m.a}`)) : eleman('p', 'Aynı tercih bulunmadı.'));

  const taslak = evAnlasmasi(veri.cevaplar, karsi);
  const eylemler = eleman('div');
  eylemler.className = 'eylemler';
  eylemler.append(dugme('Taslağı kopyala', () => kopyala(taslak)), dugme('Markdown indir', () => indir('ev-anlasmasi.md', taslak, 'text/markdown;charset=utf-8')),
    dugme('Taslağı yazdır', () => anlasmaYazdir(taslak)));
  sonuc.append(eleman('h3', 'Ev anlaşması taslağı'), eylemler, eleman('pre', taslak));
  sonuc.hidden = false;
  claudeArayuzu('uyum-claude', anlasmaIstemi(deger), 'anlasma');
  durum(`Karşılaştırma tamamlandı. ${deger.kesinKuralCatismalari.length} kesin kural çatışması var.`);
});

let paylar = null;
let transferler = [];
let satirSayaci = 0;
function kiraSonucunuGizle() {
  paylar = null;
  $('kira-sonuc').hidden = true;
  $('kira-sonuc').replaceChildren();
  $('csv').disabled = !veri.harcamalar.length;
}
function metinAlani(baslik, deger, eylem, { sayi = false, zorunlu = true } = {}) {
  const grup = eleman('div');
  const girdi = eleman('input');
  girdi.id = `girdi-${++satirSayaci}`;
  girdi.maxLength = sayi ? 20 : 60;
  if (sayi) girdi.inputMode = 'decimal';
  girdi.value = deger ?? '';
  girdi.required = zorunlu;
  girdi.addEventListener('input', () => { eylem(girdi.value); kiraSonucunuGizle(); sakla(); });
  const etiket = eleman('label', baslik);
  etiket.htmlFor = girdi.id;
  grup.append(etiket, girdi);
  return grup;
}
function giderSatirlari() {
  const yontem = veri.yontem;
  $('yontem-ipucu').textContent = {
    esit: 'Kira ve faturalar eşit bölünür.',
    oda: 'Kira ve faturalar oda alanlarına göre bölünür.',
    oran: 'Kira ve faturalar yazdığın ağırlıklara göre bölünür. Örneğin 2 ve 1, üçte iki ve üçte bir pay verir.',
  }[yontem];
  $('faturalar').replaceChildren(...veri.faturalar.map((fatura, i) => {
    const satir = eleman('div');
    satir.className = 'satir';
    satir.append(metinAlani(`Fatura ${i + 1} (TL)`, fatura, v => { veri.faturalar[i] = v; }, { sayi: true }),
      dugme(`Fatura ${i + 1} sil`, () => {
        veri.faturalar.splice(i, 1); giderSatirlari(); kiraSonucunuGizle(); sakla(); $('fatura-ekle').focus();
      }));
    return satir;
  }));
  $('kisiler').replaceChildren(...veri.kisiler.map((kisi, i) => {
    const satir = eleman('div');
    satir.className = 'satir';
    satir.append(metinAlani(`Kişi ${i + 1} adı`, kisi.ad, v => { kisi.ad = v; harcamaKisileri(); }));
    if (yontem === 'oda') satir.append(metinAlani(`Kişi ${i + 1} oda alanı (m²)`, kisi.odaM2, v => { kisi.odaM2 = v; }, { sayi: true }));
    if (yontem === 'oran') satir.append(metinAlani(`Kişi ${i + 1} ağırlığı`, kisi.oran, v => { kisi.oran = v; }, { sayi: true }));
    const sil = dugme(`Kişi ${i + 1} sil`, () => {
      veri.kisiler.splice(i, 1); giderSatirlari(); harcamaKisileri(); kiraSonucunuGizle(); sakla(); $('kisi-ekle').focus();
    });
    sil.disabled = veri.kisiler.length <= 1;
    satir.append(sil);
    return satir;
  }));
}
function harcamaKisileri() {
  const adlar = [...new Set(veri.kisiler.map(k => k.ad.trim()).filter(Boolean))];
  const onceki = $('odeyen').value;
  const secimler = new Map([...$('paylasanlar').querySelectorAll('input')].map(k => [k.value, k.checked]));
  $('odeyen').replaceChildren(secenek('', 'Ödeyen kişiyi seçin'), ...adlar.map(ad => secenek(ad, ad)));
  if (adlar.includes(onceki)) $('odeyen').value = onceki;
  $('paylasanlar').replaceChildren(...adlar.map(ad => {
    const etiket = eleman('label');
    const kutu = eleman('input');
    kutu.type = 'checkbox';
    kutu.value = ad;
    kutu.checked = secimler.get(ad) ?? true;
    etiket.append(kutu, eleman('span', ad));
    return etiket;
  }));
}
$('gider-kira').addEventListener('input', () => { veri.kira = $('gider-kira').value; kiraSonucunuGizle(); sakla(); });
$('yontem').addEventListener('change', () => { veri.yontem = $('yontem').value; giderSatirlari(); kiraSonucunuGizle(); sakla(); });
$('fatura-ekle').addEventListener('click', () => {
  veri.faturalar.push(''); giderSatirlari(); kiraSonucunuGizle(); sakla(); $('faturalar').lastElementChild.querySelector('input').focus();
});
$('kisi-ekle').addEventListener('click', () => {
  if (veri.kisiler.length >= 10) { durum('Bu hesapta en fazla 10 kişi olabilir.'); return; }
  veri.kisiler.push({ ad: '' }); giderSatirlari(); kiraSonucunuGizle(); sakla(); $('kisiler').lastElementChild.querySelector('input').focus();
});
$('kira-form').addEventListener('submit', olay => {
  olay.preventDefault();
  try {
    paylar = kiraPaylas(veri);
    const sonuc = $('kira-sonuc');
    sonuc.replaceChildren(eleman('h3', 'Kişi başı aylık pay'), tablo(['Kişi', 'Tutar'], paylar.paylar.map(p => [p.ad, tl(p.tutar)])),
      eleman('p', `Toplam ${tl(paylar.toplamKurus / 100)}`));
    sonuc.hidden = false;
    $('csv').disabled = false;
    durum('Aylık paylar hesaplandı.');
  } catch (hata) { durum(hata.message); }
});
function harcamalariCiz(hesap = borcDengele(veri.harcamalar)) {
  const sonuc = $('harcama-sonuc');
  sonuc.replaceChildren();
  transferler = hesap;
  $('csv').disabled = !paylar && !veri.harcamalar.length;
  if (!veri.harcamalar.length) return;
  const harcamalar = eleman('ul');
  veri.harcamalar.forEach((h, i) => {
    const satir = eleman('li');
    satir.append(eleman('span', `${h.odeyen} · ${tl(kurus(h.tutar) / 100)} · ${h.paylasanlar.join(', ')} `), dugme(`Harcama ${i + 1} sil`, () => {
      veri.harcamalar.splice(i, 1); harcamalariCiz(); sakla(); $('harcama-tutar').focus(); durum('Harcama silindi.');
    }));
    harcamalar.append(satir);
  });
  sonuc.append(harcamalar, eleman('h3', 'Dengeleme transferleri'));
  if (transferler.length) sonuc.append(tablo(['Ödeyen', 'Alıcı', 'Tutar'], transferler.map(t => [t.kimden, t.kime, tl(t.tutar)])));
  else sonuc.append(eleman('p', 'Bakiyeler dengede.'));
}
$('harcama-form').addEventListener('submit', olay => {
  olay.preventDefault();
  try {
    const h = { odeyen: $('odeyen').value, tutar: $('harcama-tutar').value,
      paylasanlar: [...$('paylasanlar').querySelectorAll(':checked')].map(k => k.value) };
    const adlar = new Set([...veri.harcamalar, h].flatMap(m => [m.odeyen, ...m.paylasanlar]));
    if (adlar.size > 10) throw new Error('Harcamaların toplamında en fazla 10 farklı kişi olabilir.');
    const yeniTransferler = borcDengele([...veri.harcamalar, h]);
    veri.harcamalar.push(h);
    $('harcama-tutar').value = '';
    harcamalariCiz(yeniTransferler); sakla(); durum('Harcama eklendi ve bakiyeler hesaplandı.');
  } catch (hata) { durum(hata.message); }
});
$('csv').addEventListener('click', () => {
  function hucre(deger) {
    const yazi = String(deger);
    const guvenli = /^[\s\uFEFF]*[=+\-@]/.test(yazi) || /^[\t\r\n]/.test(yazi) ? "'" + yazi : yazi;
    return '"' + guvenli.replaceAll('"', '""') + '"';
  }
  const sayi = miktar => miktar.toFixed(2).replace('.', ',');
  const satirlar = [['Tür', 'Kişi / ödeyen', 'Alıcı / paylaşanlar', 'Tutar (TL)'],
    ...(paylar?.paylar ?? []).map(p => ['Aylık pay', p.ad, '', sayi(p.tutar)]),
    ...veri.harcamalar.map(h => ['Harcama', h.odeyen, h.paylasanlar.join(', '), sayi(kurus(h.tutar) / 100)]),
    ...transferler.map(t => ['Transfer', t.kimden, t.kime, sayi(t.tutar)])];
  indir('ev-giderleri.csv', '\ufeff' + satirlar.map(s => s.map(hucre).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
});
function temaUygula() {
  if (veri.tema) document.documentElement.dataset.tema = veri.tema;
  else delete document.documentElement.dataset.tema;
}
$('tema').addEventListener('change', () => { veri.tema = $('tema').value; temaUygula(); sakla(); });
function maliyetSonucunuGizle() {
  $('maliyet-sonuc').hidden = true;
  $('maliyet-sonuc').replaceChildren();
}

function maliyetDegisti() {
  maliyetSonucunuGizle();
  sakla();
}

function maliyetAlani(id, baslik, hedef, anahtar, { tur = 'input', mod = 'decimal' } = {}) {
  const grup = eleman('div');
  const etiket = eleman('label', baslik);
  etiket.htmlFor = id;
  const girdi = eleman(tur);
  girdi.id = id;
  if (tur === 'textarea') {
    girdi.rows = 3;
    girdi.maxLength = 100_000;
  } else {
    girdi.inputMode = mod;
    girdi.maxLength = mod === 'text' ? 60 : 20;
  }
  girdi.value = hedef[anahtar] ?? '';
  girdi.addEventListener('input', () => {
    hedef[anahtar] = girdi.value;
    maliyetDegisti();
  });
  grup.append(etiket, girdi);
  return grup;
}

function maliyetGrubu(baslik, alanlar) {
  const grup = eleman('fieldset');
  const satirlar = eleman('div');
  satirlar.className = 'cift';
  satirlar.append(...alanlar);
  grup.append(eleman('legend', baslik), satirlar);
  return grup;
}

function maliyetSecenekleriniCiz() {
  $('maliyet-secenekler').replaceChildren(...veri.maliyetler.map((secenek, i) => {
    const kart = eleman('div');
    kart.className = 'kart';
    const alan = (hedef, anahtar, baslik, ayar) => maliyetAlani(`maliyet-${i}-${anahtar}`, baslik, hedef, anahtar, ayar);
    const ad = `Seçenek ${i + 1}`;
    const baslik = eleman('h3', ad);
    baslik.id = `maliyet-sec-${i}`;
    baslik.tabIndex = -1;
    kart.setAttribute('role', 'group');
    kart.setAttribute('aria-labelledby', baslik.id);

    const ilan = alan(secenek, 'ilanMetni', 'İlan metni', { tur: 'textarea' });
    const doldur = dugme('İlandan doldur', () => {
      if (!secenek.ilanMetni?.trim()) {
        durum(`${ad} için ilan metnini gir.`);
        $(`maliyet-${i}-ilanMetni`).focus();
        return;
      }
      const yeni = secenekOlustur(secenek);
      const doldurulan = ['kira', 'aidat', 'depozito', 'komisyon', 'faturalarDahil', 'yuruyerek']
        .filter(anahtar => yeni[anahtar] !== undefined && yeni[anahtar] !== secenek[anahtar]).length;
      veri.maliyetler[i] = yeni;
      maliyetSecenekleriniCiz();
      maliyetDegisti();
      $(doldur.id).focus();
      durum(doldurulan ? `${ad} için ilandan ${doldurulan} alan dolduruldu.` : 'İlandan doldurulabilecek boş alan bulunamadı.');
    });
    doldur.id = `maliyet-doldur-${i}`;
    const eylemler = eleman('div');
    eylemler.className = 'eylemler';
    eylemler.append(doldur);
    if (veri.maliyetler.length > 2) {
      eylemler.append(dugme(`${ad} sil`, () => {
        veri.maliyetler.splice(i, 1);
        maliyetSecenekleriniCiz();
        maliyetDegisti();
        $('maliyet-ekle').focus();
        durum(`${ad} silindi.`);
      }));
    }

    const ev = maliyetGrubu('Ev giderleri ve paylaşım', [
      alan(secenek, 'kira', 'Aylık kira (TL)'), alan(secenek, 'aidat', 'Aylık aidat (TL)'),
      alan(secenek, 'depozito', 'Depozito (TL veya 2 kira gibi)', { mod: 'text' }),
      alan(secenek, 'komisyon', 'Komisyon (TL veya 1 kira gibi)', { mod: 'text' }),
      alan(secenek, 'kurulum', 'Eşya ve taşınma (TL)'),
      alan(secenek, 'kisiSayisi', 'Kişi sayısı', { mod: 'numeric' }),
      alan(secenek, 'kalinacakAy', 'Kalınacak ay (varsayılan 12)', { mod: 'numeric' }),
    ]);
    const faturalar = maliyetGrubu('Aylık faturalar', [
      alan(secenek.faturalar, 'elektrik', 'Elektrik (TL)'), alan(secenek.faturalar, 'dogalgaz', 'Doğalgaz (TL)'),
      alan(secenek.faturalar, 'su', 'Su (TL)'), alan(secenek.faturalar, 'internet', 'İnternet (TL)'),
    ]);
    const faturaEtiketi = eleman('label');
    const dahil = eleman('input');
    dahil.type = 'checkbox';
    dahil.checked = secenek.faturalarDahil === true;
    faturaEtiketi.append(dahil, eleman('span', 'Bütün faturalar kiraya dahil'));
    const faturaAlanlari = [...faturalar.querySelectorAll('input')];
    const faturaAlanlariniAyarla = () => faturaAlanlari.forEach(girdi => { girdi.disabled = dahil.checked; });
    faturaAlanlariniAyarla();
    dahil.addEventListener('change', () => {
      secenek.faturalarDahil = dahil.checked;
      faturaAlanlariniAyarla();
      maliyetDegisti();
    });
    faturalar.insertBefore(faturaEtiketi, faturalar.lastElementChild);

    const ulasim = maliyetGrubu('Kişi başı ulaşım', [
      alan(secenek.ulasim, 'aylikKart_tl', 'Aylık kart (TL)'),
      alan(secenek.ulasim, 'gunluk_tl', 'Günlük toplam (TL)'),
      alan(secenek.ulasim, 'gunSayisi', 'Aylık yolculuk günü', { mod: 'numeric' }),
    ]);
    const yurumeEtiketi = eleman('label');
    const yurume = eleman('input');
    yurume.type = 'checkbox';
    yurume.checked = secenek.yuruyerek === true;
    yurumeEtiketi.append(yurume, eleman('span', 'Ulaşım yok (yürüyerek)'));
    const ulasimAlanlari = [...ulasim.querySelectorAll('input')];
    const ulasimAlanlariniAyarla = () => ulasimAlanlari.forEach(girdi => { girdi.disabled = yurume.checked; });
    ulasimAlanlariniAyarla();
    yurume.addEventListener('change', () => {
      secenek.yuruyerek = yurume.checked;
      ulasimAlanlariniAyarla();
      maliyetDegisti();
    });
    ulasim.insertBefore(yurumeEtiketi, ulasim.lastElementChild);
    kart.append(baslik, alan(secenek, 'ad', 'Seçenek adı', { mod: 'text' }), ilan, eylemler, ev, faturalar, ulasim);
    return kart;
  }));
  $('maliyet-ekle').disabled = veri.maliyetler.length >= 4;
}

$('maliyet-ekle').addEventListener('click', () => {
  if (veri.maliyetler.length >= 4) return;
  const i = veri.maliyetler.push(bosMaliyetSecenegi()) - 1;
  maliyetSecenekleriniCiz();
  maliyetDegisti();
  $(`maliyet-${i}-ad`).focus();
});

function maliyeteIlanEkle(metin) {
  let i = veri.maliyetler.findIndex(({ faturalar, ulasim, ...alanlar }) =>
    [...Object.values(alanlar), ...Object.values(faturalar), ...Object.values(ulasim)]
      .every(deger => deger == null || deger === ''));
  if (i < 0) i = veri.maliyetler.length;
  if (i >= 4) {
    durum('Dört seçenek dolu. Yeni ilan için Gerçek maliyet bölümünden bir seçenek sil.');
    return;
  }
  veri.maliyetler[i] = secenekOlustur({ ilanMetni: metin.slice(0, 100_000) });
  maliyetSecenekleriniCiz();
  maliyetDegisti();
  history.pushState(null, '', '#maliyet');
  bolumAc('maliyet');
  $(`maliyet-sec-${i}`).focus();
  durum(`İlan, Seçenek ${i + 1} olarak eklendi.`);
}

const maliyetSatirlari = [
  ['Kişi başı aylık toplam', s => tl(s.toplamKurus / 100)],
  ['En düşük hesaplanan tutara fark', s => tl(s.farkKurus / 100)],
  ['Kişi başı başlangıç nakdi', s => tl(s.baslangicNakdi / 100)],
  ['Etiket kirası', s => s.etiketKirasi === null ? 'Eksik' : tl(s.etiketKirasi / 100)],
  ['Kira payı', s => tl(s.kalemler.kira / 100)],
  ['Aidat payı', s => tl(s.kalemler.aidat / 100)],
  ['Fatura payı', s => s.faturaNotu ? `${tl(0)} (dahil)` : tl(s.kalemler.faturalar / 100)],
  ['Ulaşım', s => s.ulasimNotu ? `${tl(0)} (${s.ulasimNotu})` : tl(s.kalemler.ulasim / 100)],
  ['Komisyon ve kurulum payı', s => `${tl(s.kalemler.tekSeferlikler / 100)} (${s.kalinacakAy} aya bölündü)${s.komisyonNotu ? ` · ${s.komisyonNotu}` : ''}`],
  ['Depozito payı (geri alınacak bağlanan para)', s => tl(s.depozito / 100)],
];

$('maliyet-form').addEventListener('submit', olay => {
  olay.preventDefault();
  let sonuc;
  try {
    sonuc = karsilastir(veri.maliyetler);
  } catch (hata) {
    durum(hata.message);
    return;
  }
  const hedef = $('maliyet-sonuc');
  const baslik = eleman('h3', 'Maliyet karşılaştırması');
  baslik.tabIndex = -1;
  const secenekBasligi = s => s.eksikKritik ? `${s.ad} (eksik)` : s.ad;
  const masaustu = tablo(['Kalem', ...sonuc.liste.map(secenekBasligi)],
    maliyetSatirlari.map(([ad, deger]) => [ad, ...sonuc.liste.map(deger)]));
  masaustu.className = 'maliyet-tablo';
  for (const satir of masaustu.tBodies[0].rows) {
    const baslik = eleman('th', satir.cells[0].textContent);
    baslik.scope = 'row';
    satir.cells[0].replaceWith(baslik);
  }
  const mobil = eleman('div');
  mobil.className = 'maliyet-kartlar';
  for (const s of sonuc.liste) {
    const grup = eleman('div');
    const kalemler = eleman('dl');
    for (const [ad, deger] of maliyetSatirlari) kalemler.append(eleman('dt', ad), eleman('dd', deger(s)));
    grup.append(eleman('h4', secenekBasligi(s)), kalemler);
    mobil.append(grup);
  }
  hedef.replaceChildren(baslik);
  if (!sonuc.siralamaKesin) {
    hedef.append(eleman('p', 'Maliyet sıralaması kesin değil.'), liste(sonuc.siralamaAciklamalari));
  } else if (sonuc.etiketGercekFarkli) {
    hedef.append(eleman('p', 'En düşük etiket kirası ile en düşük gerçek aylık maliyet farklı evlerde.'));
  }
  hedef.append(masaustu, mobil);
  if (sonuc.eksikKalemler.length) {
    hedef.append(liste(sonuc.eksikKalemler));
  }
  const bilgiNotlari = sonuc.liste.flatMap(s => [s.sureNotu, s.depozitoNotu === 'Depozito girilmedi.' && s.depozitoNotu]
    .filter(Boolean).map(not => `${s.ad} · ${not}`));
  if (bilgiNotlari.length) hedef.append(liste(bilgiNotlari));
  const eylemler = eleman('div');
  eylemler.className = 'eylemler';
  eylemler.append(
    dugme('CSV kopyala', () => kopyala(maliyetCsv(sonuc))),
    dugme('CSV indir', () => indir('gercek-aylik-maliyet.csv', maliyetCsv(sonuc), 'text/csv;charset=utf-8')),
    dugme('Markdown kopyala', () => kopyala(maliyetMarkdown(sonuc))),
    dugme('Markdown indir', () => indir('gercek-aylik-maliyet.md', maliyetMarkdown(sonuc), 'text/markdown;charset=utf-8')),
  );
  hedef.append(eylemler);
  const cebim = eleman('div');
  cebim.className = 'eylemler';
  for (const s of sonuc.liste) {
    const adres = kampusCebimBaglantisi(s);
    if (!adres) continue;
    const bag = eleman('a', `Bütçeme ekle: ${s.ad}`);
    bag.className = 'dugme';
    bag.href = adres;
    bag.target = '_blank';
    bag.rel = 'noopener';
    cebim.append(bag);
  }
  if (cebim.childElementCount) {
    hedef.append(eleman('h4', 'Kampüs Cebim’e aktar'), cebim,
      eleman('p', 'Seçtiğin evin kişi başı kira, aidat, fatura ve komisyon payını “Barınma”, ulaşımı “Ulaşım” gideri olarak ekler. Başka bir evi eklersen aynı kalemler güncellenir. Bağlantıya yalnızca tutarlar girer; ilan ve ev adı girmez. Depozito geri alınacak para olduğu için eklenmez.'));
  }
  hedef.hidden = false;
  baslik.focus();
  durum('Maliyet karşılaştırması hazır.');
});

function arayuzuDoldur() {
  $('tema').value = veri.tema;
  temaUygula();
  $('ilan-metin').value = veri.metin;
  $('ortalama').value = veri.ortalama;
  kutular.forEach((k, i) => { k.checked = Boolean(veri.kontrol[i]); });
  anketCiz();
  $('gider-kira').value = veri.kira;
  $('yontem').value = veri.yontem;
  giderSatirlari();
  harcamaKisileri();
  harcamalariCiz();
  maliyetSecenekleriniCiz();
}
$('veri-sil').addEventListener('click', () => {
  if (!confirm('Bu tarayıcıdaki rehber verileri silinsin mi?')) return;
  try { localStorage.removeItem(anahtar); }
  catch { durum('Tarayıcı depolaması silinemedi.'); return; }
  veri = bosVeri();
  ilanSonucunuGizle(); uyumSonucunuGizle(); kiraSonucunuGizle(); maliyetSonucunuGizle();
  $('karsi-kod').value = $('harcama-tutar').value = $('elle-kopya').value = '';
  $('kopya-alani').hidden = true;
  arayuzuDoldur();
  durum('Bu tarayıcıdaki rehber verileri silindi.');
});
arayuzuDoldur();
konumuAc();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {
  durum('Çevrimdışı kullanım bu tarayıcıda hazırlanamadı.');
});
