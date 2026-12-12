const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const TAB = { id: 't1', name: 'T', categories: [], items: [] };

test('sanitizePrefs чистит магазины: мусор, дубли по имени и по id', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [TAB],
    prefs: {
      stores: [
        { id: 'a', name: 'Shop' },
        { id: 'b', name: ' shop ' },
        { id: 'a', name: 'Other' },
        { name: '' },
        null
      ]
    }
  });
  const stores = st.prefs.stores;
  assert.deepStrictEqual(stores.map((s) => s.name), ['Shop', 'Other']);
  assert.notStrictEqual(stores[0].id, stores[1].id);
});

test('sanitizePrefs оставляет встроенные магазины, если своих нет', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({ tabs: [TAB] });
  assert.deepStrictEqual(st.prefs.stores.map((s) => s.name), ['Local market', 'Birmarket', 'Temu', 'Ozon']);
});

test('sanitizePrefs возвращает встроенные магазины, если все свои записи невалидны', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [TAB],
    prefs: { stores: [{ name: '' }] }
  });
  const stores = WM.storage.getStores();
  assert.strictEqual(stores.length, 4);
  assert.ok(stores.some((s) => s.name === 'Local market'));
});

test('sanitizePrefs подхватывает магазин из карточки', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', store: 'NewShop' }] }]
  });
  const added = st.prefs.stores.find((s) => s.name === 'NewShop');
  assert.ok(added);
  assert.strictEqual(added.builtin, false);
});

test('sanitizePrefs чистит типы кредитов и подхватывает пользовательский из кредита', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X' }] }],
    prefs: {
      hiddenCreditTypes: ['installment', 'bogus', 'installment'],
      customCreditTypes: [{ name: 'Bank' }, { name: ' bank ' }, { name: '' }]
    },
    creditBundles: [{ id: 'b1', type: 'custom', customType: 'NeoBank', itemIds: ['i1'] }]
  });
  assert.deepStrictEqual(st.prefs.hiddenCreditTypes, ['installment']);
  assert.deepStrictEqual(st.prefs.customCreditTypes.map((c) => c.name), ['Bank', 'NeoBank']);
});

test('sanitizePrefs ограничивает ставки Ninja допустимым диапазоном', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [TAB],
    prefs: { ninjaRates: { 3: -1, 6: 999, 12: '10.5', 5: 1 } }
  });
  assert.strictEqual(st.prefs.ninjaRates[3], 6);
  assert.strictEqual(st.prefs.ninjaRates[6], 10);
  assert.strictEqual(st.prefs.ninjaRates[12], 10.5);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(st.prefs.ninjaRates, '5'), false);
});

test('sanitizePrefs приводит напоминание и срок корзины к допустимым значениям', () => {
  const WM = bootWM();
  let st = WM.storage.replaceState({ tabs: [TAB], prefs: { backupReminderDays: 5, trashRetentionDays: 10 } });
  assert.strictEqual(st.prefs.backupReminderDays, 14);
  assert.strictEqual(st.prefs.trashRetentionDays, 30);
  st = WM.storage.replaceState({ tabs: [TAB], prefs: { backupReminderDays: 7, trashRetentionDays: 365 } });
  assert.strictEqual(st.prefs.backupReminderDays, 7);
  assert.strictEqual(st.prefs.trashRetentionDays, 365);
});

test('валюта обрезается до 5 символов, пустая заменяется на стандартную', () => {
  const WM = bootWM();
  let st = WM.storage.replaceState({ tabs: [TAB], prefs: { currency: '  USDTLONG  ' } });
  assert.strictEqual(st.prefs.currency, 'USDTL');
  st = WM.storage.replaceState({ tabs: [TAB], prefs: { currency: '   ' } });
  assert.strictEqual(st.prefs.currency, '₼');
});

test('addCustomStore не создаёт дубль, deleteStore не трогает встроенный', () => {
  const WM = bootWM();
  const created = WM.storage.addCustomStore('Shop');
  assert.ok(created);
  assert.strictEqual(WM.storage.addCustomStore(' shop '), null);
  assert.strictEqual(WM.storage.getStores().filter((s) => s.name === 'Shop').length, 1);

  const builtin = WM.storage.getStores().find((s) => s.builtin);
  assert.strictEqual(WM.storage.deleteStore(builtin.id), false);
  assert.strictEqual(WM.storage.deleteStore(created.id), true);
});

test('renameStore обновляет название на карточках и отклоняет дубль', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', store: 'OldShop' }] }]
  });
  const oldStore = WM.storage.getStores().find((s) => s.name === 'OldShop');
  WM.storage.addCustomStore('OtherShop');
  assert.strictEqual(WM.storage.renameStore(oldStore.id, 'OtherShop'), false);
  assert.strictEqual(WM.storage.renameStore(oldStore.id, 'NewShop'), true);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.store, 'NewShop');
});

test('getBackupReminderOptions возвращает варианты напоминания о бэкапе', () => {
  const WM = bootWM();
  assert.deepStrictEqual(WM.storage.getBackupReminderOptions(), [0, 7, 14, 30]);
});

test('getBackupReminderLabelKey знает варианты и даёт явный fallback', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.getBackupReminderLabelKey(0), 'gen_backup_off');
  assert.strictEqual(WM.storage.getBackupReminderLabelKey(14), 'gen_backup_14');
  assert.strictEqual(WM.storage.getBackupReminderLabelKey(60), 'gen_backup_every');
});

test('createDefaultStores берёт список магазинов из WM.CONFIG.STORES', () => {
  const WM = bootWM();
  WM.CONFIG.STORES = ['Alpha', 'Beta'];
  const st = WM.storage.replaceState({ tabs: [TAB] });
  assert.deepStrictEqual(st.prefs.stores.map((s) => s.name), ['Alpha', 'Beta']);
  assert.ok(st.prefs.stores.every((s) => s.id));
});

test('setNinjaRate принимает только известный срок и диапазон, reset возвращает defaults', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.setNinjaRate(5, 10), false);
  assert.strictEqual(WM.storage.setNinjaRate(3, -1), false);
  assert.strictEqual(WM.storage.setNinjaRate(3, 12.5), true);
  assert.strictEqual(WM.storage.getNinjaRates()[3], 12.5);
  WM.storage.resetNinjaRates();
  assert.strictEqual(WM.storage.getNinjaRates()[3], 6);
});
