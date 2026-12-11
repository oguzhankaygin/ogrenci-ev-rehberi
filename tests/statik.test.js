import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { ilanCozumle, dikkatIsaretleri } from '../docs/lib/ilan.js';
import { claudeYaniti } from '../docs/lib/claude.js';
import { cevapCoz } from '../docs/lib/uyum.js';

const docs = new URL('../docs/', import.meta.url);
const oku = ad => readFileSync(new URL(ad, docs));

test('manifest, PNG boyutları ve servis çalışanı gerçek dosya ağacıyla tutarlı', async () => {
  const dosyalar = readdirSync(docs, { recursive: true, withFileTypes: true })
    .filter(girdi => girdi.isFile()).map(girdi => relative(fileURLToPath(docs), join(girdi.parentPath, girdi.name))).sort();
  const olaylar = {};
  const promise = [];
  const scope = 'https://example.test/rehber/';
  const kayit = [];
  const onbellek = {
    addAll: async liste => kayit.push(...liste),
    match: async hedef => kayit.includes('./' + hedef.slice(scope.length)) ? hedef : undefined,
  };
  const silinenler = [];
  runInNewContext(oku('sw.js').toString(), {
    URL, Promise,
    self: {
      registration: { scope },
      clients: { claim: async () => {} },
      addEventListener: (ad, dinleyici) => { olaylar[ad] = dinleyici; },
    },
    caches: {
      open: async ad => { assert.equal(ad, 'ogrenci-ev-rehberi-v1'); return onbellek; },
      keys: async () => ['ogrenci-ev-rehberi-eski', 'ogrenci-ev-rehberi-v1', 'baska'],
      delete: async ad => silinenler.push(ad),
    },
    fetch() { assert.fail('Önbellekteki sayfa ağ isteği gerektirmez.'); },
  });
  olaylar.install({ waitUntil: is => promise.push(is) });
  await promise.pop();
  assert.deepEqual(kayit.map(ad => ad.slice(2)).sort(), dosyalar);
  olaylar.activate({ waitUntil: is => promise.push(is) });
  await promise.pop();
  assert.deepEqual(silinenler, ['ogrenci-ev-rehberi-eski']);
  olaylar.fetch({ request: { method: 'GET', mode: 'navigate', url: scope }, respondWith: is => promise.push(is) });
  assert.equal(await promise.pop(), scope + 'index.html');
  const manifest = JSON.parse(oku('manifest.webmanifest'));
  for (const ikon of manifest.icons) {
    const veri = oku(ikon.src);
    if (ikon.type === 'image/png') {
      const [genislik, yukseklik] = ikon.sizes.split('x').map(Number);
      assert.equal(veri.readUInt32BE(16), genislik);
      assert.equal(veri.readUInt32BE(20), yukseklik);
    }
  }
});

test('ısınma sonrası 100 KB yapıştırılan kötü girdiler 200 ms altında işlenir', () => {
  const girdiler = ['a'.repeat(100000), '{'.repeat(100000), '-\n'.repeat(50000), ' '.repeat(99999) + '{', 'a '.repeat(50000)];
  const isle = girdi => {
    const alanlar = ilanCozumle(girdi);
    dikkatIsaretleri(girdi, alanlar);
    claudeYaniti(girdi, girdi);
    cevapCoz(girdi);
  };
  for (const girdi of girdiler) {
    isle(girdi);
    const bas = performance.now();
    isle(girdi);
    const sure = performance.now() - bas;
    assert.ok(sure < 200, `${JSON.stringify(girdi.slice(0, 6))}: ${sure.toFixed(1)} ms`);
  }
});
