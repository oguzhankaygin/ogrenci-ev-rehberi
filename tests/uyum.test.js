import test from 'node:test';
import assert from 'node:assert/strict';
import { sorular, cevapKodla, cevapCoz, uyumKarsilastir, evAnlasmasi } from '../docs/lib/uyum.js';

const cevap = () => Object.fromEntries(sorular.map(({ id }) => [id, { secim: 0, onem: 0 }]));

test('ASCII paylaşım kodu bütün cevapları taşır ve bozulmayı reddeder', () => {
  const anket = Object.fromEntries(sorular.map(({ id, secenekler }, i) => [id, { secim: i % secenekler.length, onem: i % 4 }]));
  const kod = cevapKodla(anket);
  assert.match(kod, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(cevapCoz(kod), anket);
  for (const bozuk of [null, '', kod + '\n', kod.replace('OER1', 'OER2'), kod.slice(0, -1) + (kod.endsWith('0') ? '1' : '0'), 'f'.repeat(100000)]) {
    assert.equal(cevapCoz(bozuk), null);
  }
  assert.throws(() => cevapKodla({}));
});

test('uyum, yüksek önemi ağırlıklandırır ve kesin kural çatışmasını ayırır', () => {
  const a = cevap();
  const b = cevap();
  b.uyku = { secim: 1, onem: 3 };
  a.sigara = { secim: 1, onem: 1 };
  const sonuc = uyumKarsilastir(a, b);
  assert.equal(sonuc.yuzde, 70);
  assert.equal(sonuc.tamUyumlar.length, 13);
  assert.deepEqual(sonuc.konusulacaklar.map(m => m.id), ['uyku', 'sigara']);
  assert.equal(sonuc.konusulacaklar[1].yakin, true);
  assert.deepEqual(sonuc.kesinKuralCatismalari.map(m => m.id), ['uyku']);
  assert.equal(uyumKarsilastir(a, a).yuzde, 100);
  const taslak = evAnlasmasi(a, b, ['Ece', 'Deniz']);
  assert.match(taslak, /Ece · Deniz/);
  for (const baslik of ['Temizlik takvimi', 'Sessiz saatler', 'Misafir kuralı', 'Ortak giderler', 'Anlaşmazlık olursa']) assert.ok(taslak.includes(baslik));
  assert.doesNotMatch(taslak, /hukuki tavsiye/);
});

test('esnek ve komşu cevaplar kısmi uyumdur, kesin kural çatışması sayılmaz', () => {
  const a = cevap();
  const b = cevap();
  a.sessizlik = { secim: 0, onem: 3 };
  b.sessizlik = { secim: 2, onem: 0 };
  a.temizlik = { secim: 0, onem: 3 };
  b.temizlik = { secim: 1, onem: 3 };
  a.butce = { secim: 0, onem: 3 };
  b.butce = { secim: 3, onem: 0 };
  const sonuc = uyumKarsilastir(a, b);
  assert.deepEqual(sonuc.kesinKuralCatismalari.map(m => m.id), ['butce']);
  assert.deepEqual(sonuc.konusulacaklar.map(m => m.id), ['butce', 'sessizlik', 'temizlik']);
  assert.ok(sonuc.konusulacaklar.filter(m => m.yakin).length === 2);
  assert.equal(sonuc.yuzde, Math.round(100 * (12 + 2.5 + 2.5) / 27));
});
