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

const ITEM = { t: 'X', p: 1, q: '', l: '', s: '', g: [], k: 0, r: 'medium' };

test('снимок ограничен 100 категориями', () => {
  const S = bootShare();
  const categories = [];
  for (let i = 0; i < 120; i++) categories.push({ name: 'C' + i, items: [ITEM] });
  const snap = S.buildSnapshot({ name: 'N', currency: '₼', categories: categories });
  assert.strictEqual(snap.c.length, 100);
});

test('общий лимит 200 позиций распределяется между категориями', () => {
  const S = bootShare();
  const items = [];
  for (let i = 0; i < 100; i++) items.push(ITEM);
  const snap = S.buildSnapshot({
    name: 'N', currency: '₼',
    categories: [{ name: 'A', items: items }, { name: 'B', items: items }, { name: 'C', items: items }]
  });
  assert.strictEqual(snap.c.length, 2);
  const total = snap.c.reduce((sum, c) => sum + c.i.length, 0);
  assert.strictEqual(total, 200);
});

test('категория без валидных позиций отбрасывается', () => {
  const S = bootShare();
  const snap = S.buildSnapshot({
    name: 'N', currency: '₼',
    categories: [{ name: 'Empty', items: [] }, { name: 'Full', items: [ITEM] }]
  });
  assert.strictEqual(snap.c.length, 1);
  assert.strictEqual(snap.c[0].n, 'Full');
});

test('пустой снимок получает имена по умолчанию', async () => {
  const S = bootShare();
  const out = await S.decode(await S.encode({ v: 1, c: [] }, ''), '');
  assert.strictEqual(out.n, 'List');
  assert.strictEqual(out.cur, '');
  assert.deepStrictEqual(out.c, []);
});

test('слишком длинный токен отклоняется', async () => {
  const S = bootShare();
  assert.strictEqual(await S.decode('a'.repeat(300001), ''), null);
  assert.strictEqual(S.getLastError(), 'format');
  assert.strictEqual(S.isEncryptedToken('a'.repeat(300001)), false);
});

test('неизвестный маркер сжатия даёт ошибку формата', async () => {
  const S = bootShare();
  const token = Buffer.from([5, 1, 2, 3]).toString('base64url');
  assert.strictEqual(await S.decode(token, ''), null);
  assert.strictEqual(S.getLastError(), 'format');
});

test('unwrapFile требует непустой токен и правильное приложение', () => {
  const S = bootShare();
  assert.strictEqual(S.unwrapFile(JSON.stringify({ app: 'WM_CHECKLIST', v: 1, token: '' })), null);
  assert.strictEqual(S.unwrapFile(JSON.stringify({ app: 'Other', v: 1, token: 'abc' })), null);
  assert.strictEqual(S.unwrapFile(S.wrapFile('', 'X')), null);
});

test('wrapFile обрезает имя вкладки до 100 символов', () => {
  const S = bootShare();
  const out = S.unwrapFile(S.wrapFile('abc', 'x'.repeat(300)));
  assert.strictEqual(out.token, 'abc');
  assert.strictEqual(out.name.length, 100);
});

test('parseHash сохраняет знак равенства внутри токена', () => {
  const S = bootShare();
  assert.deepStrictEqual(S.parseHash('#share=abc=def'), { token: 'abc=def', encrypted: false });
  assert.deepStrictEqual(S.parseHash('share-enc=abc'), { token: 'abc', encrypted: true });
});
