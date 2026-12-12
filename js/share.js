/* ==========================================================================
   WM_CHECKLIST - ССЫЛКА НА СПИСОК: СНИМОК, СЖАТИЕ, ШИФРОВАНИЕ И РАЗБОР
   ========================================================================== */
(function (global) {
  'use strict';

  var WM = (global.WMChecklist = global.WMChecklist || {});

  var SNAP_VERSION = 1;
  var MAX_ITEMS = 200;
  var MAX_CATEGORIES = 100;
  var MAX_TOKEN_CHARS = 300000;
  var MAX_JSON_BYTES = 2 * 1024 * 1024;
  var MAX_ENVELOPE_ITERATIONS = 1000000;
  var PBKDF2_ITERATIONS = 310000;
  var PRIORITIES = ['critical', 'very_important', 'medium', 'desirable', 'optional'];
  var lastError = '';

  function setError(reason) {
    lastError = reason;
    return null;
  }

  function truncate(value, max) {
    var s = String(value === undefined || value === null ? '' : value).trim();
    return s.length > max ? s.slice(0, max) : s;
  }

  function toNumber(value) {
    if (WM.utils && WM.utils.toNumber) return WM.utils.toNumber(value);
    var n = parseFloat(value);
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  }

  /* В ссылку попадают только безопасные http(s)-адреса; dbx:// фото не передаём */
  function sanitizeUrl(value) {
    if (WM.utils && WM.utils.sanitizeUrl) return WM.utils.sanitizeUrl(value);
    var s = String(value || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
  }

  function sanitizeImage(value) {
    var s = String(value || '').trim();
    if (!/^https?:\/\//i.test(s)) return '';
    if (WM.utils && WM.utils.sanitizeImageUrl) return WM.utils.sanitizeImageUrl(s);
    return s;
  }

  function normalizeImages(list) {
    if (!Array.isArray(list)) return [];
    for (var i = 0; i < list.length; i++) {
      var url = sanitizeImage(list[i]);
      if (url) return [url];
    }
    return [];
  }

  function normalizePriority(value) {
    return PRIORITIES.indexOf(value) !== -1 ? value : 'medium';
  }

  function normalizeItem(raw) {
    var it = (raw && typeof raw === 'object') ? raw : {};
    return {
      t: truncate(it.t, 200) || 'Untitled',
      p: toNumber(it.p),
      q: truncate(it.q, WM.CONFIG.SHARE_NOTE_LIMIT),
      l: sanitizeUrl(it.l),
      s: truncate(it.s, 100),
      g: normalizeImages(it.g),
      k: (it.k === 1 || it.k === true) ? 1 : 0,
      r: normalizePriority(it.r)
    };
  }

  /* Строгий разбор снимка: неизвестная версия и отсутствующие категории отклоняются */
  function normalizeSnapshot(raw) {
    var snap = (raw && typeof raw === 'object') ? raw : null;
    if (!snap || snap.v !== SNAP_VERSION || !Array.isArray(snap.c)) return null;

    var total = 0;
    var categories = [];
    for (var i = 0; i < snap.c.length && categories.length < MAX_CATEGORIES; i++) {
      var cat = snap.c[i];
      if (!cat || typeof cat !== 'object') continue;
      var rawItems = Array.isArray(cat.i) ? cat.i : [];
      var items = [];
      for (var j = 0; j < rawItems.length && total < MAX_ITEMS; j++) {
        items.push(normalizeItem(rawItems[j]));
        total++;
      }
      if (items.length > 0) {
        categories.push({ n: truncate(cat.n, 100) || 'Category', i: items });
      }
    }

    return {
      v: SNAP_VERSION,
      n: truncate(snap.n, 100) || 'List',
      cur: truncate(snap.cur, 5),
      c: categories
    };
  }

  function concatBytes(chunks) {
    var total = 0;
    chunks.forEach(function (c) { total += c.length; });
    var out = new Uint8Array(total);
    var offset = 0;
    chunks.forEach(function (c) {
      out.set(c, offset);
      offset += c.length;
    });
    return out;
  }

  function utf8ToBytes(text) {
    return new TextEncoder().encode(String(text));
  }

  function bytesToUtf8(bytes) {
    return new TextDecoder('utf-8').decode(bytes);
  }

  function readAll(readable, limit) {
    var reader = readable.getReader();
    var chunks = [];
    var total = 0;

    function step() {
      return reader.read().then(function (res) {
        if (res.done) return concatBytes(chunks);
        var chunk = res.value instanceof Uint8Array ? res.value : new Uint8Array(res.value);
        total += chunk.length;
        if (total > limit) {
          try { reader.cancel(); } catch (e) {}
          throw new Error('too_large');
        }
        chunks.push(chunk);
        return step();
      });
    }

    return step();
  }

  function pipeBytes(bytes, transform) {
    var writer = transform.writable.getWriter();
    var readPromise = readAll(transform.readable, MAX_JSON_BYTES);
    writer.write(bytes).then(function () {
      return writer.close();
    }).catch(function () {});
    return readPromise;
  }

  function compressPayload(bytes) {
    if (typeof CompressionStream !== 'function') {
      return Promise.resolve(concatBytes([new Uint8Array([0]), bytes]));
    }
    return pipeBytes(bytes, new CompressionStream('deflate-raw')).then(function (compressed) {
      return concatBytes([new Uint8Array([1]), compressed]);
    });
  }

  function decompressPayload(bytes) {
    if (bytes.length === 0) return Promise.reject(new Error('empty'));
    var marker = bytes[0];
    var body = bytes.subarray(1);
    if (marker === 0) return Promise.resolve(body);
    if (marker !== 1) return Promise.reject(new Error('format'));
    if (typeof DecompressionStream !== 'function') {
      var err = new Error('unsupported');
      err.code = 'unsupported';
      return Promise.reject(err);
    }
    return pipeBytes(body, new DecompressionStream('deflate-raw'));
  }

  function getCrypto() {
    if (global.crypto && global.crypto.subtle) return global.crypto;
    if (typeof crypto !== 'undefined' && crypto && crypto.subtle) return crypto;
    if (typeof require === 'function') {
      try { return require('node:crypto').webcrypto; } catch (e) {}
    }
    return null;
  }

  function randomBytes(length) {
    var c = getCrypto();
    if (!c || !c.getRandomValues) return null;
    var out = new Uint8Array(length);
    c.getRandomValues(out);
    return out;
  }

  function deriveKey(password, salt, iterations) {
    var c = getCrypto();
    if (!c) return Promise.reject(new Error('crypto_unavailable'));
    return c.subtle.importKey('raw', utf8ToBytes(password), { name: 'PBKDF2' }, false, ['deriveKey'])
      .then(function (baseKey) {
        return c.subtle.deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
          baseKey,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      });
  }

  function b64urlEncode(bytes) {
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    var b64 = (typeof btoa === 'function')
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlDecode(text) {
    var s = String(text || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var binary;
    if (typeof atob === 'function') {
      binary = atob(s);
    } else if (typeof Buffer !== 'undefined') {
      binary = Buffer.from(s, 'base64').toString('binary');
    } else {
      throw new Error('no_base64');
    }
    var out = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }

  function encryptPayload(payloadBytes, password) {
    var salt = randomBytes(16);
    var iv = randomBytes(12);
    var c = getCrypto();
    if (!salt || !iv || !c) return Promise.reject(new Error('crypto_unavailable'));
    return deriveKey(password, salt, PBKDF2_ITERATIONS).then(function (key) {
      return c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, payloadBytes);
    }).then(function (cipher) {
      var envelope = {
        v: 1,
        alg: 'AES-GCM',
        kdf: 'PBKDF2-SHA256',
        iter: PBKDF2_ITERATIONS,
        salt: b64urlEncode(salt),
        iv: b64urlEncode(iv),
        data: b64urlEncode(new Uint8Array(cipher))
      };
      return b64urlEncode(utf8ToBytes(JSON.stringify(envelope)));
    });
  }

  /* Конверт узнаём по форме, а не по флагу: decode работает и без parseHash */
  function parseEnvelope(bytes) {
    if (bytes.length === 0 || bytes[0] !== 0x7b) return null;
    try {
      var obj = JSON.parse(bytesToUtf8(bytes));
      if (!obj || obj.v !== 1 || obj.alg !== 'AES-GCM' || obj.kdf !== 'PBKDF2-SHA256') return null;
      if (typeof obj.salt !== 'string' || typeof obj.iv !== 'string' || typeof obj.data !== 'string') return null;
      return obj;
    } catch (e) {
      return null;
    }
  }

  /* Структурная проверка: зашифрованный токен - это JSON-конверт, обычный - маркер с payload */
  function isEncryptedToken(token) {
    var text = String(token || '');
    if (!text || text.length > MAX_TOKEN_CHARS) return false;
    try {
      return !!parseEnvelope(b64urlDecode(text));
    } catch (e) {
      return false;
    }
  }

  function decryptPayload(envelope, password) {
    var c = getCrypto();
    if (!c) return Promise.reject(new Error('crypto_unavailable'));
    var iterations = parseInt(envelope.iter, 10);
    if (!isFinite(iterations) || iterations < 10000 || iterations > MAX_ENVELOPE_ITERATIONS) {
      var err = new Error('format');
      err.code = 'format';
      return Promise.reject(err);
    }
    var salt;
    var iv;
    var data;
    try {
      salt = b64urlDecode(envelope.salt);
      iv = b64urlDecode(envelope.iv);
      data = b64urlDecode(envelope.data);
    } catch (e) {
      var err2 = new Error('format');
      err2.code = 'format';
      return Promise.reject(err2);
    }
    return deriveKey(password || '', salt, iterations).then(function (key) {
      return c.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
    }).then(function (plain) {
      return new Uint8Array(plain);
    });
  }

  function decodeToken(token, password) {
    var bytes;
    try {
      bytes = b64urlDecode(token);
    } catch (e) {
      return Promise.resolve(setError('format'));
    }

    var envelope = parseEnvelope(bytes);
    var payloadPromise;
    if (envelope) {
      // Зашифрованный снимок всегда создавался с непустым паролем
      payloadPromise = String(password || '') === ''
        ? Promise.reject({ password: true })
        : decryptPayload(envelope, password).catch(function (err) {
            if (err && err.code === 'format') return Promise.reject(err);
            return Promise.reject({ password: true });
          });
    } else {
      payloadPromise = Promise.resolve(bytes);
    }

    return payloadPromise.then(function (payloadBytes) {
      return decompressPayload(payloadBytes);
    }).then(function (jsonBytes) {
      var snapshot = normalizeSnapshot(JSON.parse(bytesToUtf8(jsonBytes)));
      if (!snapshot) return setError('format');
      return snapshot;
    }).catch(function (err) {
      if (err && err.code === 'unsupported') return setError('unsupported');
      if (err && err.password) return setError('password');
      return setError('format');
    });
  }

  WM.share = {
    /* Компактный снимок выбранных категорий и позиций одной вкладки */
    buildSnapshot: function (selection) {
      var sel = (selection && typeof selection === 'object') ? selection : {};
      var categories = Array.isArray(sel.categories) ? sel.categories : [];
      return normalizeSnapshot({
        v: SNAP_VERSION,
        n: sel.name,
        cur: sel.currency,
        c: categories.map(function (cat) {
          var c = (cat && typeof cat === 'object') ? cat : {};
          var items = Array.isArray(c.items) ? c.items : [];
          return {
            n: c.name,
            i: items.map(function (it) {
              var item = (it && typeof it === 'object') ? it : {};
              return {
                t: item.title,
                p: item.price,
                q: item.note,
                l: item.link,
                s: item.store,
                g: item.images,
                k: item.checked ? 1 : 0,
                r: item.priority
              };
            })
          };
        })
      });
    },

    /* Снимок -> байты JSON -> маркер сжатия -> (пароль) AES-GCM -> base64url */
    encode: function (snapshot, password) {
      var normalized = normalizeSnapshot(snapshot);
      if (!normalized) return Promise.reject(new Error('invalid_snapshot'));
      return compressPayload(utf8ToBytes(JSON.stringify(normalized))).then(function (payload) {
        if (!password) return b64urlEncode(payload);
        return encryptPayload(payload, password);
      });
    },

    decode: function (token, password) {
      lastError = '';
      var text = String(token || '');
      if (!text || text.length > MAX_TOKEN_CHARS) return Promise.resolve(setError('format'));
      return decodeToken(text, password);
    },

    getLastError: function () { return lastError; },

    isEncryptedToken: isEncryptedToken,

    parseHash: function (hash) {
      var h = String(hash || '');
      if (h.charAt(0) === '#') h = h.slice(1);
      var idx = h.indexOf('=');
      if (idx === -1) return null;
      var key = h.slice(0, idx);
      var token = h.slice(idx + 1);
      if (!token || (key !== 'share' && key !== 'share-enc')) return null;
      return { token: token, encrypted: key === 'share-enc' };
    },

    /* Файл-обёртка для длинной ссылки: тот же токен плюс имя вкладки */
    wrapFile: function (token, name) {
      return JSON.stringify({
        app: 'WM_CHECKLIST',
        v: 1,
        token: String(token || ''),
        name: truncate(name, 100)
      });
    },

    unwrapFile: function (text) {
      try {
        var obj = JSON.parse(String(text || ''));
        if (!obj || obj.app !== 'WM_CHECKLIST' || obj.v !== 1) return null;
        if (typeof obj.token !== 'string' || !obj.token) return null;
        return { token: obj.token, name: truncate(obj.name, 100) };
      } catch (e) {
        return null;
      }
    }
  };
})(window);
