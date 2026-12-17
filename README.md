# wordfreq-en-ts

How common is an English word? `wordfreq-en-ts` answers with the same numbers
as the Python library [wordfreq](https://github.com/rspeer/wordfreq) 3.1.1 by
Robyn Speer, ported to TypeScript for English only.

- **Same answers as Python.** Tested against more than 15,000 values recorded from
  wordfreq 3.1.1. All of them match exactly, including Python's quirks.
- **No dependencies.** No file or network access at runtime.
- **Runs everywhere.** One ES module build for Node 22.12+, Chrome, Firefox and Safari.
- **You choose the data size.** A 105 KB word list for browsers, or a 1.3 MB one
  for rare words (sizes gzipped).

```sh
npm install wordfreq-en-ts
```

## Usage

```ts
import { createWordfreq } from "wordfreq-en-ts";
import small from "wordfreq-en-ts/small";

const wf = createWordfreq(small);

wf.zipfFrequency("frequency");               // 4.36
wf.wordFrequency("the");                     // 0.0537
wf.wordFrequency("New York");                // 0.000207
wf.zipfFrequency("2022");                    // 4.71
wf.zipfFrequency("zzqxv");                   // 0
wf.zipfFrequency("zzqxv", { minimum: 1.5 }); // 1.5
wf.topWords(3);                              // ["the", "to", "and"]
```

You import a word list and pass it in, so your bundle only contains the list you
use. Load the large list on demand when you need rare words:

```ts
const { default: large } = await import("wordfreq-en-ts/large");
const wf = createWordfreq(large);

wf.zipfFrequency("defenestration"); // 1.85  (0 with the small list)
```

CommonJS works too: on Node 22.12 and later, `require("wordfreq-en-ts")` loads the
ES module directly.

## The Zipf scale

`zipfFrequency` gives the base-10 logarithm of how many times a word appears per
billion words. It is easier to read than a raw proportion:

| Zipf | Meaning | Examples |
|---|---|---|
| 7–8 | Extremely common | the (7.73) |
| 5–6 | Common | New York (5.32), y'all (5.02) |
| 3–4 | Uncommon | frequency (4.36), café (3.75), 😀 (3.03) |
| 1–2 | Rare (large list only) | serendipity (2.74), defenestration (1.85) |
| 0 | Not in the list | zzqxv |

`wordFrequency` gives the same information as a proportion between 0 and 1. For
example, 0.0537 means that 5.37% of all words are "the".

## Which list?

| List | Words | Rarest word covered | Size (gzipped) | Load time |
|---|---|---|---|---|
| `wordfreq-en-ts/small` | 28,917 | about 1 per million words (Zipf 3) | 105 KB | ~3 ms |
| `wordfreq-en-ts/large` | 321,180 | about 1 per 100 million words (Zipf 1) | 1.3 MB | ~50 ms |

Use **small** in browsers, or anywhere you only need to tell common words from
uncommon ones. Use **large** on servers, or when rare words matter. On phones,
load the large list on demand or in a web worker.

## API

```ts
function createWordfreq(wordlist: string): Wordfreq;

interface Wordfreq {
  wordFrequency(text: string, options?: { minimum?: number }): number;
  zipfFrequency(text: string, options?: { minimum?: number }): number;
  topWords(n: number, options?: { asciiOnly?: boolean }): string[];
}

function tokenize(text: string): string[];
function lossyTokenize(text: string): string[];
function zipfToFreq(zipf: number): number;
function freqToZipf(freq: number): number;
```

| TypeScript | Python wordfreq |
|---|---|
| `wf.wordFrequency(text, { minimum })` | `word_frequency(text, "en", wordlist, minimum)` |
| `wf.zipfFrequency(text, { minimum })` | `zipf_frequency(text, "en", wordlist, minimum)` |
| `wf.topWords(n, { asciiOnly })` | `top_n_list("en", n, wordlist, ascii_only)` |
| `tokenize(text)` | `tokenize(text, "en")` |
| `lossyTokenize(text)` | `lossy_tokenize(text, "en")` |
| `zipfToFreq(zipf)` / `freqToZipf(freq)` | `zipf_to_freq` / `freq_to_zipf` |

**`createWordfreq`** reads the list once (about 3 ms for small and 50 ms for large)
and throws if the list is malformed. Every other function is synchronous and
never throws.

**`wordFrequency`** returns a proportion, rounded to 3 significant digits.
**`zipfFrequency`** returns a Zipf value, rounded to 2 decimals. Both:

- ignore case, using full Unicode case folding: `THE`, `ﬁsh` and `ſun` all work.
- split phrases into words and combine them so the rarest word dominates:
  1/f = 1/f₁ + 1/f₂ + …
- estimate numbers from their shape. Multi-digit numbers have their digits replaced
  by 0 for the lookup, then a Benford's-law estimate is applied, with a separate
  curve for 4-digit years. Any Unicode decimal digits count, so `٢٠٢٢` scores the
  same as `2022`.
- return `minimum` (default 0) when any word is unknown. `minimum` uses the same
  scale as the result: a proportion for `wordFrequency`, a Zipf value for
  `zipfFrequency`.

**`topWords`** returns the most common words in order, skipping entries that start
with a multi-digit number. Use `asciiOnly` to keep only ASCII words.

**`tokenize`** splits text into the words that wordfreq counts. It splits on
Unicode word boundaries, leaves out punctuation, separates short elisions such as
`d'` and `l'` before a vowel, and keeps runs of Chinese, Japanese and Thai text
whole. **`lossyTokenize`** does the same, then turns curly quotes into straight
ones. Lookups use `lossyTokenize`.

```ts
tokenize("Don’t panic: it’s 2026!");      // ["don’t", "panic", "it’s", "2026"]
lossyTokenize("Don’t panic: it’s 2026!"); // ["don't", "panic", "it's", "2026"]
```

## Matching Python

Python wordfreq 3.1.1 is the source of truth, and the port copies its behaviour
even where that behaviour is surprising. The test suite compares against answers
recorded from Python:

| Test set | Cases | Result |
|---|---|---|
| Words sampled evenly from both lists, plus every bucket boundary | 11,636 | all exact |
| Numbers and years, including Unicode digits | 1,000 | all exact |
| Edge cases: contractions, emoji, URLs, CJK, ligatures, minimums | 560 lookups, 232 tokenizations | all exact |
| English sentences from two public-domain novels, plus stress sentences | 2,008 lookups, 1,004 tokenizations | all exact |
| `topWords` with unusual `n` | 32 | all exact |

The same tests pass in Node 22.12 and 24, and in Chromium, Firefox and WebKit.

To get this close, the port doesn't use the JavaScript engine's own text rules:

- **Word and grapheme boundaries** are computed from tables extracted from
  Python's `regex` module, not with `Intl.Segmenter`, which differs from Python
  and from browser to browser.
- **Case folding** uses a table generated from Python's `str.casefold()`.
- **Logarithms and rounding** reproduce CPython exactly, including
  round-half-to-even.

### Python quirks that are kept on purpose

- **Curly apostrophes.** Python only straightens them after splitting, so
  `y'all` scores 5.02 but `y’all` scores 0. This is kept.
- **`topWords(0)`** returns `["the"]`, as `top_n_list("en", 0)` does.
  `topWords(-1)` does the same, and `topWords(2.5)` returns 3 words.
- **`minimum` is not rounded** when a word is unknown, but it is rounded when it
  wins over a known word's frequency.
- **A NaN minimum is ignored** for known words, because Python's `max(freq, nan)`
  returns `freq`.
- **Errors become NaN.** Where Python would raise an error (for example
  `zipfFrequency` with `minimum: 400`), this port returns `NaN`.

### Known differences

- **New Unicode 17 combining marks.** JavaScript engines normalize text
  (`String.prototype.normalize`) with their own Unicode version. Python 3.14 uses
  Unicode 16, so a few combining marks added in Unicode 17 may be ordered
  differently. Ordinary English text is not affected.

## Limits of the data

The word lists are a fixed snapshot of the data in wordfreq 3.1.1 and will not
change. Newer words such as recent product names or slang score 0 or lower than
they would today. Number and year estimates are formulas from
wordfreq, not counts.

## Development

```sh
npm install
npm test                 # Node
npx playwright install   # once
npm run test:browser     # Chromium, Firefox, WebKit
npm run build && npm run size && npm run bench
```

The data and test fixtures are generated from the Python package. Contributors
only need these steps when updating them:

```sh
python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
.venv/bin/python scripts/build_data.py       # src/data/{small,large}.ts
.venv/bin/python scripts/build_casefold.py   # src/casefold.ts, src/breaks.ts
.venv/bin/python scripts/build_fixtures.py   # test/fixtures.json
```

The generated files are committed, so you don't need Python to build or test.

## License and credits

- **Code:** Apache License 2.0. This port is derived from wordfreq, Copyright 2022
  Robyn Speer. See [LICENSE](LICENSE).
- **Word-frequency data** (`wordfreq-en-ts/small`, `wordfreq-en-ts/large`):
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), adapted from
  wordfreq 3.1.1 by Robyn Speer and converted to a new format. If you
  redistribute the lists, give the same credit and keep the same licence.

wordfreq's data comes from Wikipedia, OpenSubtitles 2018, SUBTLEX (by Marc
Brysbaert et al., freely available data), NewsCrawl, GlobalVoices, Google Books
Ngrams, OSCAR, ParaCrawl, the Leeds Internet Corpus, Twitter and Reddit. See
[NOTICE.md](NOTICE.md) for the full credits and licence terms.

If you use this in research, please cite wordfreq:

> Robyn Speer. (2022). rspeer/wordfreq: v3.0 (v3.0.2). Zenodo.
> https://doi.org/10.5281/zenodo.7199437

This is an independent port. Robyn Speer and the wordfreq project have not
endorsed or reviewed it.
