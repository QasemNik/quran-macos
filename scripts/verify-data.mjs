import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataDir = join(root, 'public', 'data');
const surahs = JSON.parse(readFileSync(join(dataDir, 'surahs.json'), 'utf8'));
const searchIndex = JSON.parse(readFileSync(join(dataDir, 'search-index.json'), 'utf8'));

assert.equal(surahs.length, 114, 'Expected 114 surahs');
assert.equal(searchIndex.length, 114, 'Search index must contain 114 surahs');
assert.equal(existsSync(join(dataDir, 'resources.json')), false, 'Lite edition must not include a resource catalogue');
assert.equal(existsSync(join(dataDir, 'res')), false, 'Lite edition must not include translation/tafsir data');

let ayahTotal = 0;
let previousPage = 0;
let canonicalBismillah = '';
for (let surahIndex = 0; surahIndex < surahs.length; surahIndex += 1) {
  const meta = surahs[surahIndex];
  assert.equal(Number.isInteger(meta.number), true, `Invalid surah number: ${meta.number}`);
  assert.equal(meta.number, surahIndex + 1, `Surah ordering error at ${meta.number}`);
  const file = join(dataDir, `surah_${String(meta.number).padStart(3, '0')}.json`);
  const editions = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(Array.isArray(editions), true, `${file} must contain an edition array`);
  assert.equal(editions.length, 1, `${file} must contain exactly one Arabic edition`);
  const edition = editions[0];
  assert.equal(edition.number, meta.number, `Surah number mismatch in ${file}`);
  assert.equal(edition.numberOfAyahs, meta.numberOfAyahs, `Ayah count mismatch in ${file}`);
  assert.equal(edition.edition?.identifier, 'quran-simple', `Unexpected Quran edition in ${file}`);
  assert.equal(edition.ayahs.length, meta.numberOfAyahs, `Ayah array length mismatch in ${file}`);
  assert.equal(searchIndex[meta.number - 1].length, meta.numberOfAyahs, `Search index length mismatch in surah ${meta.number}`);

  if (meta.number === 1) {
    canonicalBismillah = edition.ayahs[0].text;
  } else if (meta.number === 9) {
    assert.equal('bismillah' in edition, false, 'Surah 9 must not have a Bismillah heading');
  } else {
    assert.equal(edition.bismillah, canonicalBismillah, `Bismillah heading mismatch in surah ${meta.number}`);
    const firstWords = edition.ayahs[0].text.split(' ').slice(0, 4).join(' ');
    assert.notEqual(firstWords, canonicalBismillah, `Bismillah prefix not stripped in surah ${meta.number}`);
  }

  for (let index = 0; index < edition.ayahs.length; index += 1) {
    const ayah = edition.ayahs[index];
    assert.equal(ayah.numberInSurah, index + 1, `Ayah numbering error in surah ${meta.number}`);
    assert.equal(typeof ayah.text, 'string', `Missing ayah text in ${meta.number}:${index + 1}`);
    assert.ok(ayah.text.trim().length > 0, `Empty ayah text in ${meta.number}:${index + 1}`);
    assert.equal(searchIndex[meta.number - 1][index], ayah.text, `Search index text differs at ${meta.number}:${index + 1}`);
    assert.ok(Number.isInteger(ayah.page) && ayah.page >= previousPage && ayah.page <= 604, `Invalid/non-monotonic page at ${meta.number}:${index + 1}`);
    previousPage = ayah.page;
  }
  ayahTotal += meta.numberOfAyahs;
}
assert.equal(ayahTotal, 6236, 'Expected 6,236 ayahs in total');

// Optional alternate scripts (رسم النص) live in public/data/scripts/. When the
// directory is present, every bundle must cover the same 6,236 ayahs as the
// default text and store the Bismillah once instead of inside the first ayah.
const scriptsDir = join(dataDir, 'scripts');
if (existsSync(scriptsDir)) {
  const expectedScripts = new Map([
    ['simple-min', 'quran-simple-min.sql'],
    ['simple-plain', 'quran-simple-plain.sql'],
    ['uthmani', 'quran-uthmani.sql'],
    ['uthmani-min', 'quran-uthmani-min.sql'],
  ]);
  const files = readdirSync(scriptsDir).filter((name) => name.endsWith('.json')).sort();
  assert.deepEqual(
    files,
    [...expectedScripts.keys()].map((id) => `${id}.json`).sort(),
    'Unexpected script bundle set in public/data/scripts',
  );
  for (const file of files) {
    const id = file.slice(0, -'.json'.length);
    const script = JSON.parse(readFileSync(join(scriptsDir, file), 'utf8'));
    assert.equal(script.id, id, `Script id mismatch in ${file}`);
    assert.equal(script.source, expectedScripts.get(id), `Unexpected source in ${file}`);
    assert.equal(typeof script.bismillah, 'string', `Missing Bismillah in ${file}`);
    assert.ok(script.bismillah.trim().length > 0, `Empty Bismillah in ${file}`);
    assert.equal(Array.isArray(script.surahs) && script.surahs.length, 114, `${file} must contain 114 surahs`);
    let scriptTotal = 0;
    for (let index = 0; index < surahs.length; index += 1) {
      const meta = surahs[index];
      const texts = script.surahs[index];
      assert.equal(texts.length, meta.numberOfAyahs, `Ayah count mismatch in ${file}, surah ${meta.number}`);
      assert.ok(
        texts.every((text) => typeof text === 'string' && text.trim().length > 0),
        `Empty ayah text in ${file}, surah ${meta.number}`,
      );
      if (meta.number !== 1 && meta.number !== 9) {
        const firstWords = texts[0].split(' ').slice(0, 4).join(' ');
        assert.notEqual(firstWords, script.bismillah, `Bismillah prefix not stripped in ${file}, surah ${meta.number}`);
      }
      scriptTotal += texts.length;
    }
    assert.equal(scriptTotal, 6236, `${file} must contain 6,236 ayahs`);
  }
  console.log(`Script bundles verified: ${files.length} (${files.join(', ')}).`);
}

// Mushaf images are optional for the web app; Electron enables the page viewer only
// when the full set of 604 pages and the ayah-coordinate file are present.
const pagesDir = join(root, 'electron', 'pages');
let pageImagesComplete = false;
if (existsSync(pagesDir)) {
  const names = new Set(readdirSync(pagesDir));
  const pageImageCount = [...names].filter((name) => /^\d+\.webp$/.test(name)).length;
  pageImagesComplete = names.has('boxes.json') && Array.from({ length: 604 }, (_, index) => `${index + 1}.webp`).every((name) => names.has(name));
  if (pageImageCount > 0) assert.equal(pageImagesComplete, true, 'Partial Mushaf image set: include all 604 pages and boxes.json or remove the partial set');
}

console.log(`Data verification passed: ${surahs.length} surahs, ${ayahTotal} ayahs, 0 translation/tafsir resources.`);
console.log(pageImagesComplete ? 'Mushaf pages: all 604 images and boxes.json present.' : 'Mushaf pages: optional image set not installed; page viewer will remain disabled.');
