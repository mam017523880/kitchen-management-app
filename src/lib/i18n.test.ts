import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const NAMESPACES = ['common', 'dashboard', 'checklist', 'notifications', 'authentication'];
const LANGS = ['en', 'bn', 'ar'];

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('Trilingual translation JSON files have 100% key parity across en, bn, ar', () => {
  for (const ns of NAMESPACES) {
    const basePath = path.resolve(`src/locales/en/${ns}.json`);
    const baseObj = JSON.parse(fs.readFileSync(basePath, 'utf-8'));
    const baseKeys = collectKeys(baseObj);

    for (const lang of LANGS) {
      const targetPath = path.resolve(`src/locales/${lang}/${ns}.json`);
      const targetObj = JSON.parse(fs.readFileSync(targetPath, 'utf-8'));
      const targetKeys = collectKeys(targetObj);
      assert.deepEqual(
        targetKeys,
        baseKeys,
        `Key mismatch in ${lang}/${ns}.json`
      );
    }
  }
});

test('Strict language isolation: no Bangla/Arabic mixed labels in English, and no Bangla in Arabic', () => {
  const banglaRegex = /[\u0980-\u09FF]/;
  const arabicRegex = /[\u0600-\u06FF]/;

  for (const ns of NAMESPACES) {
    const enContent = fs.readFileSync(path.resolve(`src/locales/en/${ns}.json`), 'utf-8');
    assert.equal(banglaRegex.test(enContent), false, `Bangla leaked into en/${ns}.json`);
    assert.equal(arabicRegex.test(enContent), false, `Arabic leaked into en/${ns}.json`);

    const bnContent = fs.readFileSync(path.resolve(`src/locales/bn/${ns}.json`), 'utf-8');
    assert.equal(arabicRegex.test(bnContent), false, `Arabic leaked into bn/${ns}.json`);

    const arContent = fs.readFileSync(path.resolve(`src/locales/ar/${ns}.json`), 'utf-8');
    assert.equal(banglaRegex.test(arContent), false, `Bangla leaked into ar/${ns}.json`);
  }
});
