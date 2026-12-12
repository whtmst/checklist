const test = require('node:test');
const assert = require('node:assert');

function bootShare() {
  global.window = {};
  global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  ['../js/config.js', '../js/share.js'].forEach((rel) => {
    try { delete require.cache[require.resolve(rel)]; } catch (e) {}
  });
  // share.js читает лимиты из WM.CONFIG, поэтому config.js нужен и здесь
  require('../js/config.js');
  require('../js/share.js');
  return global.window.WMChecklist.share;
}

const SNAP = {
  v: 1, n: 'Дом', cur: '₼',
  c: [{ n: 'Техника', i: [{ t: 'Чехол', p: 5, q: 'синий', l: '', s: 'Ozon', g: [], k: 1, r: 'very_important' }] }]
};

test('снимок переживает кодирование и декодирование', async () => {
  const S = bootShare();
  assert.deepStrictEqual(await S.decode(await S.encode(SNAP, ''), ''), SNAP);
});

test('мусор в токене возвращает null', async () => {
  const S = bootShare();
  assert.strictEqual(await S.decode('%%%not-base64%%%', ''), null);
  assert.strictEqual(S.getLastError(), 'format');
});

test('пароль защищает снимок', async () => {
  const S = bootShare();
  const token = await S.encode(SNAP, 'пароль');
  assert.strictEqual(await S.decode(token, 'неверный'), null);
  assert.strictEqual(S.getLastError(), 'password');
  assert.deepStrictEqual(await S.decode(token, 'пароль'), SNAP);
});

test('parseHash понимает оба вида', () => {
  const S = bootShare();
  assert.deepStrictEqual(S.parseHash('#share=abc'), { token: 'abc', encrypted: false });
  assert.deepStrictEqual(S.parseHash('#share-enc=abc'), { token: 'abc', encrypted: true });
  assert.strictEqual(S.parseHash('#other'), null);
  assert.strictEqual(S.parseHash('#share='), null);
});

test('файл-обёртка переживает запись и чтение', () => {
  const S = bootShare();
  const text = S.wrapFile('abc', 'Дом');
  assert.deepStrictEqual(S.unwrapFile(text), { token: 'abc', name: 'Дом' });
  assert.strictEqual(S.unwrapFile('{}'), null);
  assert.strictEqual(S.unwrapFile('не json'), null);
});

test('лишние фото и опасные ссылки отбрасываются', async () => {
  const S = bootShare();
  const snap = { v: 1, n: 'T', cur: '₼', c: [{ n: 'C', i: [
    { t: 'X', p: 1, q: '', l: 'javascript:alert(1)', s: '', g: ['dbx://photos/a.webp', 'https://a/1.png', 'https://a/2.png'], k: 0, r: 'medium' }
  ] }] };
  const out = await S.decode(await S.encode(snap, ''), '');
  assert.strictEqual(out.c[0].i[0].l, '');
  assert.deepStrictEqual(out.c[0].i[0].g, ['https://a/1.png']);
});

test('неизвестная версия отклоняется', async () => {
  const S = bootShare();
  await assert.rejects(() => S.encode({ v: 99 }, ''));
  const raw = Buffer.from('0' + JSON.stringify({ v: 99, n: 'T', c: [] })).toString('base64url');
  assert.strictEqual(await S.decode(raw, ''), null);
});

test('buildSnapshot обрезает строки и жёсткие лимиты', () => {
  const S = bootShare();
  const long = 'x'.repeat(300);
  const hugeNote = 'y'.repeat(600);
  const items = [];
  for (let i = 0; i < 250; i++) {
    items.push({
      title: long, price: '5', note: hugeNote, priority: 'nope',
      images: ['https://a/1.png', 'https://a/2.png']
    });
  }
  const snap = S.buildSnapshot({ name: long, currency: 'TOOLONG', categories: [{ name: long, items: items }] });
  assert.strictEqual(snap.v, 1);
  assert.strictEqual(snap.n.length, 100);
  assert.strictEqual(snap.cur.length, 5);
  assert.strictEqual(snap.c[0].n.length, 100);
  const count = snap.c.reduce((sum, c) => sum + c.i.length, 0);
  assert.strictEqual(count, 200);
  assert.strictEqual(snap.c[0].i[0].t.length, 200);
  assert.strictEqual(snap.c[0].i[0].q.length, 500);
  assert.strictEqual(snap.c[0].i[0].r, 'medium');
  assert.deepStrictEqual(snap.c[0].i[0].g, ['https://a/1.png']);
});

test('битый JSON внутри токена даёт ошибку формата', async () => {
  const S = bootShare();
  const token = Buffer.from('0not-json').toString('base64url');
  assert.strictEqual(await S.decode(token, ''), null);
  assert.strictEqual(S.getLastError(), 'format');
});

test('без DecompressionStream распаковка даёт unsupported', async () => {
  const S = bootShare();
  const token = await S.encode(SNAP, '');
  const saved = global.DecompressionStream;
  global.DecompressionStream = undefined;
  try {
    assert.strictEqual(await S.decode(token, ''), null);
    assert.strictEqual(S.getLastError(), 'unsupported');
  } finally {
    global.DecompressionStream = saved;
  }
});

test('isEncryptedToken различает зашифрованный и обычный токен', async () => {
  const S = bootShare();
  const plain = await S.encode(SNAP, '');
  const encrypted = await S.encode(SNAP, 'пароль');
  assert.strictEqual(S.isEncryptedToken(encrypted), true);
  assert.strictEqual(S.isEncryptedToken(plain), false);
  assert.strictEqual(S.isEncryptedToken('%%%not-base64%%%'), false);
  assert.strictEqual(S.isEncryptedToken(''), false);
});

test('пустой пароль для зашифрованного снимка даёт password', async () => {
  const S = bootShare();
  const token = await S.encode(SNAP, 'пароль');
  assert.strictEqual(await S.decode(token, ''), null);
  assert.strictEqual(S.getLastError(), 'password');
});

test('пароль не кешируется между попытками', async () => {
  const S = bootShare();
  const token = await S.encode(SNAP, 'пароль');
  assert.strictEqual(await S.decode(token, 'неверный'), null);
  assert.deepStrictEqual(await S.decode(token, 'пароль'), SNAP);
  assert.strictEqual(await S.decode(token, 'неверный'), null);
  assert.strictEqual(S.getLastError(), 'password');
});
