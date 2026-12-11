import test from 'node:test';
import assert from 'node:assert/strict';
import { kurus, kiraPaylas, borcDengele } from '../docs/lib/gider.js';

test('aylık tutar kuruşu kuruşuna tutar ve artan kuruşlar sıralı dağıtılır', () => {
  const kisiler = [{ ad: 'A', odaM2: '7,5', oran: 2 }, { ad: 'B', odaM2: 9, oran: 1 }, { ad: 'C', odaM2: 13.5, oran: 1 }];
  for (const [yontem, beklenen] of [['esit', [4001, 4001, 4000]], ['oda', [3000, 3601, 5401]], ['oran', [6001, 3001, 3000]]]) {
    const sonuc = kiraPaylas({ kira: '100,01', faturalar: ['20,01'], kisiler, yontem });
    assert.equal(sonuc.toplamKurus, 12002);
    assert.deepEqual(sonuc.paylar.map(p => p.kurus), beklenen);
    assert.equal(sonuc.paylar.reduce((a, p) => a + p.kurus, 0), sonuc.toplamKurus);
  }
  assert.equal(kurus('12.345,67'), 1234567);
  assert.throws(() => kurus('-10'));
  assert.throws(() => kiraPaylas({ kira: 10, kisiler: [{ ad: 'A', oran: 0 }], yontem: 'oran' }));
});

test('transferler bakiyeleri sıfırlar ve n−1 sınırını aşmaz', () => {
  const sonuc = borcDengele([
    { odeyen: 'A', tutar: '10,01', paylasanlar: ['A', 'B', 'C'] },
    { odeyen: 'B', tutar: '1,00', paylasanlar: ['C'] },
  ]);
  assert.ok(sonuc.length <= 2);
  const bakiye = new Map([['A', 667], ['B', -234], ['C', -433]]);
  for (const { kimden, kime, kurus } of sonuc) {
    bakiye.set(kimden, bakiye.get(kimden) + kurus);
    bakiye.set(kime, bakiye.get(kime) - kurus);
  }
  assert.deepEqual([...bakiye.values()], [0, 0, 0]);
});

test('açgözlü dağıtımın kaçırdığı en kısa transfer çözümünü bulur', () => {
  const sonuc = borcDengele([
    { odeyen: 'A', tutar: 8, paylasanlar: ['D'] },
    { odeyen: 'B', tutar: 9, paylasanlar: ['C'] },
    { odeyen: 'A', tutar: 2, paylasanlar: ['E'] },
  ]);
  assert.equal(sonuc.length, 3);
  const bakiye = new Map([['A', 1000], ['B', 900], ['C', -900], ['D', -800], ['E', -200]]);
  for (const { kimden, kime, kurus } of sonuc) {
    bakiye.set(kimden, bakiye.get(kimden) + kurus);
    bakiye.set(kime, bakiye.get(kime) - kurus);
  }
  assert.deepEqual([...bakiye.values()], [0, 0, 0, 0, 0]);
});
