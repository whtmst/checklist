// scripts/verify.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsonFiles = ['manifest.json', ...readdirSync(join(root, 'locales')).filter((f) => f.endsWith('.json')).map((f) => join('locales', f))];

for (const rel of jsonFiles) {
  JSON.parse(readFileSync(join(root, rel), 'utf8'));
  console.log('JSON OK', rel);
}

const load = (lang) => JSON.parse(readFileSync(join(root, 'locales', `${lang}.json`), 'utf8'));
const [ru, en, az] = ['ru', 'en', 'az'].map(load);
const keys = Object.keys(ru);
let failed = false;

for (const [name, dict] of [['en', en], ['az', az]]) {
  const missing = keys.filter((k) => !(k in dict));
  const extra = Object.keys(dict).filter((k) => !(k in ru));
  if (missing.length || extra.length) {
    failed = true;
    console.error(`${name}: missing ${missing.length}, extra ${extra.length}`);
  }
}

for (const k of keys) {
  const values = [ru[k], en[k], az[k]];
  if (values.some((v) => !String(v || '').trim())) {
    failed = true;
    console.error('empty value', k);
  }
  const ph = (s) => (String(s).match(/\{[^}]+\}/g) || []).sort().join(',');
  if (ph(values[0]) !== ph(values[1]) || ph(values[0]) !== ph(values[2])) {
    failed = true;
    console.error('placeholder mismatch', k);
  }
}

if (failed) process.exit(1);
console.log('Locales OK, keys:', keys.length);
