'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const bundle = esbuild.buildSync({
  stdin: {
    contents: [
      "export { runAdvancedSearch, hasAdvancedTerms, correctAdvancedRanges, rangeWarningText } from './src/lib/advancedSearch';",
      "export { buildAdvancedIndex } from './src/lib/advancedSearchIndex';",
      "export { normalizeAdvancedSearch, normalizeSearch, getAdvancedHighlight } from './src/lib/quranData';",
    ].join('\n'),
    resolveDir: root,
    sourcefile: 'advanced-search-test-entry.ts',
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  alias: { '@': path.join(root, 'src') },
  write: false,
  define: { 'import.meta.env.BASE_URL': '"/"' },
  logLevel: 'silent',
}).outputFiles[0].text;

const filename = path.join(root, 'advanced-search-test.bundle.cjs');
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(root);
loaded._compile(bundle, filename);

const {
  runAdvancedSearch,
  hasAdvancedTerms,
  correctAdvancedRanges,
  rangeWarningText,
  buildAdvancedIndex,
  normalizeAdvancedSearch,
  normalizeSearch,
  getAdvancedHighlight,
} = loaded.exports;

/** Small fixed rasm: the simple script shown to the user. */
const texts = [
  ['قُلْ هُوَ اللَّهُ أَحَدٌ', 'اللَّهُ الصَّمَدُ', 'النصارىٰ ليست اليهود'],
  ['عَلَّمَ الْإِنْسَانَ مَا يَعْلَمْ', 'وَمِمَّا رَزَقْنَاهُمْ يُنفِقُونَ'],
];

/** The same ayahs written with Uthmani spelling, dagger alef and Quranic signs. */
const uthmaniTexts = [
  ['قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'ٱللَّهُ ٱلصَّمَدُ', 'ٱلنَّصَٰرَىٰ لَيۡسَتِ ٱلۡيَهُودُ'],
  ['عَلَّمَ ٱلْإِنسَانَ مَا يَعْلَمْ', 'وَمِمَّا رَزَقْنَاهُمْ يُنفِقُونَ'],
];

const index = buildAdvancedIndex([texts], 0);
const crossIndex = buildAdvancedIndex([texts, uthmaniTexts], 0);
const crossMaqsuraIndex = buildAdvancedIndex([texts, uthmaniTexts], 0, { unifyAlefMaksura: true });

/** Each written form of ا and ى appears as its own ayah. */
const formsTexts = [[
  'أحد', 'إحد', 'آحد', 'ٱحد', 'احد', 'ىعلم', 'يعلم',
]];
const formsIndex = buildAdvancedIndex([formsTexts], 0);
const formsMaqsuraIndex = buildAdvancedIndex([formsTexts], 0, { unifyAlefMaksura: true });

const base = {
  mode: 'phrase',
  match: 'word',
  scope: 'all',
  currentSurah: 1,
  currentFromAyah: null,
  currentToAyah: null,
  surahFrom: 1,
  surahTo: null,
  surahFromAyah: null,
  surahToAyah: null,
  applyAyahRangeToAllSurahs: false,
  juzFrom: null,
  juzTo: null,
  hizbFrom: null,
  hizbTo: null,
  phrase: '',
  allWords: '',
  anyWords: '',
  exclude: '',
  unifyAlefMaksura: false,
};

const refs = (result) => result.results.map((item) => [
  item.surahNumber,
  item.ayahNumber,
  item.lastAyah ?? null,
]);

/** juz / hizbQuarter (1..240) for the small fixture above. */
const scopeMetadata = {
  juz: [[1, 1, 2], [2, 2]],
  hizbQuarter: [[1, 1, 2], [3, 3]],
};

/** Three surahs so a "middle" surah can be checked against the ayah range. */
const rangeTexts = [
  ['بقرة', 'احد'],
  ['فلق', 'صبح', 'ليل', 'نور', 'غاسق'],
  ['ناس', 'وسواس'],
];
const rangeIndex = buildAdvancedIndex([rangeTexts], 0);
/** Everything is in juz 1; juz 2 selects no ayah. */
const rangeMetadata = {
  juz: [[1, 1], [1, 1, 1, 1, 1], [1, 1]],
  hizbQuarter: [[1, 1], [1, 1, 1, 1, 1], [1, 1]],
};

test('phrase matches a word sequence and may continue across ayahs', () => {
  const result = runAdvancedSearch(index, {
    ...base,
    phrase: 'الله احد الله الصمد',
  });
  assert.deepEqual(refs(result), [[1, 1, 2]]);
});

test('letter phrase finds the same text without spaces', () => {
  const result = runAdvancedSearch(index, {
    ...base,
    match: 'letters',
    phrase: 'الله الصمد',
  });
  assert.deepEqual(refs(result), [[1, 2, null]]);
});

test('all words requires every positive term in the same ayah', () => {
  const result = runAdvancedSearch(index, {
    ...base,
    mode: 'all',
    allWords: 'الله احد',
  });
  assert.deepEqual(refs(result), [[1, 1, null]]);
});

test('any words collects either term and without-words filters the result', () => {
  const any = runAdvancedSearch(index, {
    ...base,
    mode: 'any',
    anyWords: 'احد الصمد',
  });
  assert.deepEqual(refs(any), [[1, 1, null], [1, 2, null]]);

  const filtered = runAdvancedSearch(index, {
    ...base,
    mode: 'any',
    anyWords: 'احد الصمد',
    exclude: 'الصمد',
  });
  assert.deepEqual(refs(filtered), [[1, 1, null]]);
});

test('word matching is whole-word while letter matching is a substring', () => {
  const words = runAdvancedSearch(index, {
    ...base,
    mode: 'any',
    match: 'word',
    anyWords: 'لم',
  });
  assert.deepEqual(refs(words), []);

  const letters = runAdvancedSearch(index, {
    ...base,
    mode: 'any',
    match: 'letters',
    anyWords: 'لم',
  });
  assert.deepEqual(refs(letters), [[2, 1, null]]);
});

test('search scope limits results to the whole Quran, the current surah, or a chosen surah', () => {
  const query = {
    ...base,
    mode: 'any',
    anyWords: 'احد علم',
  };
  assert.deepEqual(refs(runAdvancedSearch(index, query)), [[1, 1, null], [2, 1, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, scope: 'current', currentSurah: 2 })), [[2, 1, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, scope: 'surah', surahFrom: 1 })), [[1, 1, null]]);
});

test('current surah scope can limit search to an optional ayah range', () => {
  const query = {
    ...base,
    scope: 'current',
    currentSurah: 1,
    mode: 'any',
    match: 'letters',
    anyWords: 'الله',
  };
  assert.deepEqual(refs(runAdvancedSearch(index, query)), [[1, 1, null], [1, 2, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, currentFromAyah: 2 })), [[1, 2, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, currentToAyah: 1 })), [[1, 1, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, currentFromAyah: 2, currentToAyah: 2 })), [[1, 2, null]]);
});

test('surah scope supports an optional second surah and optional ayah boundaries', () => {
  const query = {
    ...base,
    scope: 'surah',
    surahFrom: 1,
    mode: 'any',
    match: 'letters',
    anyWords: 'الله',
  };
  assert.deepEqual(refs(runAdvancedSearch(index, query)), [[1, 1, null], [1, 2, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, surahTo: 2 })), [[1, 1, null], [1, 2, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, surahFromAyah: 2, surahToAyah: 2 })), [[1, 2, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, surahTo: 2, surahFromAyah: 2 })), [[1, 2, null]]);
});

test('combined scope intersects surah, juz and hizb quarter ranges', () => {
  const query = {
    ...base,
    scope: 'combined',
    mode: 'any',
    match: 'letters',
    anyWords: 'الله',
  };
  assert.deepEqual(refs(runAdvancedSearch(index, query, scopeMetadata)), [[1, 1, null], [1, 2, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, juzFrom: 2 }, scopeMetadata)), []);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, hizbFrom: 2 }, scopeMetadata)), []);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, hizbFrom: 3 }, scopeMetadata)), []);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, surahFrom: 2 }, scopeMetadata)), []);
  assert.deepEqual(
    refs(runAdvancedSearch(index, { ...query, surahFrom: 2, juzFrom: 2, hizbFrom: 3, anyWords: 'علم' }, scopeMetadata)),
    [[2, 1, null]]
  );
});

test('combined scope keeps phrase continuity only inside the same allowed run', () => {
  const query = {
    ...base,
    scope: 'combined',
    phrase: 'الصمد النصارىٰ',
  };
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, juzTo: 1 }, scopeMetadata)), []);
  assert.deepEqual(
    refs(runAdvancedSearch(index, { ...query, juzFrom: 1, juzTo: 2 }, scopeMetadata)),
    [[1, 2, 3]]
  );
});

test('combined scope corrects reversed ranges and fails closed without metadata', () => {
  const query = {
    ...base,
    scope: 'combined',
    mode: 'any',
    anyWords: 'احد',
    surahFrom: 2,
    surahTo: 1,
    juzFrom: 2,
    juzTo: 1,
    hizbFrom: 3,
    hizbTo: 1,
  };
  assert.deepEqual(refs(runAdvancedSearch(index, query, scopeMetadata)), [[1, 1, null]]);
  assert.deepEqual(refs(runAdvancedSearch(index, query)), []);
});

test('reversed surah, juz, hizb and ayah ranges are corrected with a warning', () => {
  const { query, labels } = correctAdvancedRanges({
    ...base,
    surahFrom: 110,
    surahTo: 80,
    surahFromAyah: 20,
    surahToAyah: 5,
    currentFromAyah: 9,
    currentToAyah: 4,
    juzFrom: 10,
    juzTo: 2,
    hizbFrom: 200,
    hizbTo: 3,
  });
  assert.equal(query.surahFrom, 80);
  assert.equal(query.surahTo, 110);
  assert.equal(query.surahFromAyah, 5);
  assert.equal(query.surahToAyah, 20);
  assert.equal(query.currentFromAyah, 4);
  assert.equal(query.currentToAyah, 9);
  assert.equal(query.juzFrom, 2);
  assert.equal(query.juzTo, 10);
  assert.equal(query.hizbFrom, 3);
  assert.equal(query.hizbTo, 200);
  assert.deepEqual(labels, ['الآيات', 'السور', 'الآيات', 'الأجزاء', 'أرباع الأحزاب']);
  assert.match(rangeWarningText(labels), /^تنبيه: تم تصحيح ترتيب .+ \(من ≤ إلى\)\.$/);
  assert.equal(rangeWarningText(labels).includes('السور'), true);

  const unchanged = correctAdvancedRanges({ ...base, surahFrom: 11, surahTo: 100 });
  assert.deepEqual(unchanged.labels, []);
  assert.equal(unchanged.query.surahFrom, 11);
  assert.equal(unchanged.query.surahTo, 100);
});

test('an empty selected range returns no results', () => {
  const query = {
    ...base,
    scope: 'combined',
    mode: 'any',
    anyWords: 'الله',
  };
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, juzFrom: 3, juzTo: 3 }, scopeMetadata)), []);
  assert.deepEqual(refs(runAdvancedSearch(index, { ...query, hizbFrom: 4, hizbTo: 4 }, scopeMetadata)), []);
  assert.deepEqual(
    refs(runAdvancedSearch(index, { ...query, surahFrom: 1, juzFrom: 2, juzTo: 2 }, scopeMetadata)),
    []
  );
});

test('ayah range keeps its default boundary behaviour unless applied to every surah', () => {
  const query = {
    ...base,
    scope: 'surah',
    surahFrom: 1,
    surahTo: 3,
    surahFromAyah: 1,
    surahToAyah: 2,
    mode: 'any',
    anyWords: 'غاسق',
  };
  // Default: the middle surah is unrestricted, so ayah 5 of surah 2 still matches.
  assert.deepEqual(refs(runAdvancedSearch(rangeIndex, query)), [[2, 5, null]]);
  // Opt-in: ayah 5 is outside 1..2 of every surah, so nothing matches.
  assert.deepEqual(
    refs(runAdvancedSearch(rangeIndex, { ...query, applyAyahRangeToAllSurahs: true })),
    []
  );
  // Opt-in still allows ayahs inside the range of a middle surah.
  assert.deepEqual(
    refs(runAdvancedSearch(rangeIndex, { ...query, applyAyahRangeToAllSurahs: true, anyWords: 'صبح' })),
    [[2, 2, null]]
  );
});

test('combined scope with no surah selected filters juz and hizb across all surahs', () => {
  const query = {
    ...base,
    scope: 'combined',
    surahFrom: null,
    surahTo: null,
    mode: 'any',
    anyWords: 'غاسق',
  };
  assert.deepEqual(refs(runAdvancedSearch(rangeIndex, query, rangeMetadata)), [[2, 5, null]]);
  assert.deepEqual(refs(runAdvancedSearch(rangeIndex, { ...query, juzFrom: 2, juzTo: 2 }, rangeMetadata)), []);
  assert.deepEqual(refs(runAdvancedSearch(rangeIndex, { ...query, hizbFrom: 2, hizbTo: 2 }, rangeMetadata)), []);
  assert.deepEqual(
    refs(runAdvancedSearch(rangeIndex, { ...query, surahTo: 1, anyWords: 'احد' }, rangeMetadata)),
    [[1, 2, null]]
  );
});

test('combined scope honours the option to apply the ayah range to every surah', () => {
  const query = {
    ...base,
    scope: 'combined',
    surahFrom: 1,
    surahTo: 3,
    surahFromAyah: 1,
    surahToAyah: 2,
    mode: 'any',
    anyWords: 'غاسق',
  };
  assert.deepEqual(refs(runAdvancedSearch(rangeIndex, query, rangeMetadata)), [[2, 5, null]]);
  assert.deepEqual(
    refs(runAdvancedSearch(rangeIndex, { ...query, applyAyahRangeToAllSurahs: true }, rangeMetadata)),
    []
  );
});

test('empty positive input never matches every ayah', () => {
  assert.equal(hasAdvancedTerms({ ...base, mode: 'all' }), false);
  assert.deepEqual(runAdvancedSearch(index, { ...base, mode: 'all' }).results, []);
  assert.deepEqual(runAdvancedSearch(index, { ...base, mode: 'any', match: 'letters' }).results, []);
});

test('multi-term highlighting covers each matched term', () => {
  const highlight = getAdvancedHighlight(index.texts[0][0], ['الله', 'احد']);
  assert.ok(highlight.segments.filter((segment) => segment.highlight).length >= 2);
  assert.ok(highlight.snippetSegments.filter((segment) => segment.highlight).length >= 2);
  assert.equal(highlight.snippetSegments.map((segment) => segment.text).join(''), highlight.snippet);
});

test('alef variants ا أ إ آ ٱ normalize to ا in both query and text', () => {
  assert.equal(normalizeAdvancedSearch('أ'), 'ا');
  assert.equal(normalizeAdvancedSearch('إ'), 'ا');
  assert.equal(normalizeAdvancedSearch('آ'), 'ا');
  assert.equal(normalizeAdvancedSearch('ٱ'), 'ا');

  const result = runAdvancedSearch(formsIndex, {
    ...base,
    mode: 'any',
    anyWords: 'احد',
  });
  assert.deepEqual(refs(result), [[1, 1, null], [1, 2, null], [1, 3, null], [1, 4, null], [1, 5, null]]);
});

test('Persian ی always matches Arabic ي', () => {
  assert.equal(normalizeAdvancedSearch('ی'), 'ي');
  const result = runAdvancedSearch(formsIndex, {
    ...base,
    mode: 'any',
    anyWords: 'یعلم',
  });
  assert.deepEqual(refs(result), [[1, 7, null]]);
});

test('alef maqsura ى and ي stay distinct when the option is off', () => {
  assert.equal(normalizeAdvancedSearch('ى'), 'ى');
  assert.deepEqual(refs(runAdvancedSearch(formsIndex, {
    ...base,
    mode: 'any',
    anyWords: 'ىعلم',
  })), [[1, 6, null]]);
  assert.deepEqual(refs(runAdvancedSearch(formsIndex, {
    ...base,
    mode: 'any',
    anyWords: 'يعلم',
  })), [[1, 7, null]]);
});

test('alef maqsura ى matches ي when the option is on', () => {
  assert.equal(normalizeAdvancedSearch('ى', { unifyAlefMaksura: true }), 'ي');
  assert.deepEqual(refs(runAdvancedSearch(formsMaqsuraIndex, {
    ...base,
    mode: 'any',
    anyWords: 'ىعلم',
    unifyAlefMaksura: true,
  })), [[1, 6, null], [1, 7, null]]);
});

test('other Arabic letters remain distinct', () => {
  for (const char of ['ة', 'ه', 'ؤ', 'و', 'ئ', 'ي', 'ء', 'ا']) {
    assert.equal(normalizeAdvancedSearch(char), char);
  }
  assert.equal(normalizeAdvancedSearch('ؤ'), 'ؤ');
  assert.notEqual(normalizeAdvancedSearch('ة'), normalizeAdvancedSearch('ه'));
  assert.notEqual(normalizeAdvancedSearch('ؤ'), normalizeAdvancedSearch('و'));
  assert.notEqual(normalizeAdvancedSearch('ئ'), normalizeAdvancedSearch('ي'));
  assert.notEqual(normalizeAdvancedSearch('ء'), normalizeAdvancedSearch('ا'));

  assert.deepEqual(refs(runAdvancedSearch(index, {
    ...base,
    mode: 'any',
    anyWords: 'ؤمما',
  })), []);
  assert.deepEqual(refs(runAdvancedSearch(index, {
    ...base,
    mode: 'any',
    anyWords: 'ءحد',
  })), []);
});

test('cross-script search finds Uthmani spelling and shows the selected simple script once', () => {
  const result = runAdvancedSearch(crossIndex, {
    ...base,
    mode: 'any',
    anyWords: 'ٱللَّهُ',
  });
  assert.deepEqual(refs(result), [[1, 1, null], [1, 2, null]]);
  assert.equal(result.results[0].text, texts[0][0]);

  const highlight = getAdvancedHighlight(result.results[0].text, ['ٱللَّهُ']);
  assert.ok(highlight.segments.some((segment) => segment.highlight));
});

test('Uthmani dagger alef and annotation marks match the simple rasm', () => {
  const phrase = 'ٱلنَّصَٰرَىٰ لَيۡسَتِ ٱلۡيَهُودُ';
  assert.equal(
    normalizeAdvancedSearch(phrase),
    normalizeAdvancedSearch('النصارىٰ ليست اليهود')
  );
  const result = runAdvancedSearch(crossIndex, { ...base, phrase });
  assert.deepEqual(refs(result), [[1, 3, null]]);
  assert.equal(result.results[0].text, texts[0][2]);
});

test('cross-script phrase search preserves consecutive ayahs', () => {
  const result = runAdvancedSearch(crossIndex, {
    ...base,
    phrase: 'ٱللَّهُ أَحَدٌ ٱللَّهُ ٱلصَّمَدُ',
  });
  assert.deepEqual(refs(result), [[1, 1, 2]]);
  assert.equal(result.results[0].text, texts[0][0]);
});

test('cross-script search works with the maqsura option on', () => {
  const result = runAdvancedSearch(crossMaqsuraIndex, {
    ...base,
    mode: 'any',
    anyWords: ' ٱللَّهُ',
    unifyAlefMaksura: true,
  });
  assert.deepEqual(refs(result), [[1, 1, null], [1, 2, null]]);
});

test('ordinary search normalization and highlighting are unchanged', () => {
  // The legacy normalizer still merges its existing variants; only advanced
  // search uses the strict normalizer introduced for this feature.
  assert.equal(normalizeSearch('أحد'), normalizeSearch('احد'));
  assert.equal(normalizeSearch('ؤ'), normalizeSearch('و'));
  assert.equal(normalizeAdvancedSearch('ؤ'), 'ؤ');
});
