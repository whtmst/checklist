const path = require('node:path');

function makeLocalStorage() {
  const mem = {};
  return {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
    clear: () => { Object.keys(mem).forEach((k) => delete mem[k]); }
  };
}

function resetWM() {
  delete global.window;
  delete global.localStorage;
  ['js/i18n.js', 'js/config.js', 'js/storage.js'].forEach((rel) => {
    try { delete require.cache[require.resolve(path.join(__dirname, '../../', rel))]; } catch (e) {}
  });
}

function bootWM(storage) {
  resetWM();
  global.window = {};
  global.localStorage = storage || makeLocalStorage();
  require('../../js/i18n.js');
  require('../../js/config.js');
  require('../../js/storage.js');
  const WM = global.window.WMChecklist;
  WM.i18n._injectCacheForTest('en', {});
  return WM;
}

module.exports = { bootWM, resetWM };
