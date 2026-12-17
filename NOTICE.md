# NOTICE

wordfreq-en-ts
Copyright 2026 michynow

## Source code: Apache License 2.0

wordfreq-en-ts is a TypeScript port of the English-language parts of
**wordfreq 3.1.1** by **Robyn Speer** (<https://github.com/rspeer/wordfreq>),
Copyright 2022 Robyn Speer, licensed under the Apache License, Version 2.0.

The port re-implements wordfreq's lookup, tokenization, number-estimation and
top-n logic in TypeScript. Changes from the original: only English is
supported; the code was translated from Python to TypeScript; word boundaries
come from the JavaScript `Intl.Segmenter` (ICU) instead of the Python `regex`
module; random word generation and language detection are not included.

## Word-frequency data: CC BY-SA 4.0

The files `src/data/small.ts` and `src/data/large.ts` (compiled to
`dist/data/small.js` and `dist/data/large.js`) are **adapted** from the files
`small_en.msgpack.gz` and `large_en.msgpack.gz` distributed with wordfreq 3.1.1.
They were converted from gzipped msgpack to a plain-text format (one line per
frequency bucket, words separated by spaces). No words or frequencies were
added, removed or changed.

That data is licensed under the Creative Commons Attribution-ShareAlike 4.0
International licence (<https://creativecommons.org/licenses/by-sa/4.0/>), and
so are these adapted files. If you redistribute them, or adapt them further,
you must give credit as below and share your adaptation under the same licence.

Credit: *Word frequencies from wordfreq 3.1.1 by Robyn Speer
(<https://github.com/rspeer/wordfreq>), CC BY-SA 4.0, converted to a new format
by wordfreq-en-ts.*

### Sources credited by wordfreq

The following is reproduced from wordfreq's README, which credits the sources
its data is built from.

wordfreq contains data extracted from **Google Books Ngrams**
(<http://books.google.com/ngrams>) and Google Books Syntactic Ngrams
(<http://commondatastorage.googleapis.com/books/syntactic-ngrams/index.html>).
The terms of use of this data are:

> Ngram Viewer graphs and data may be freely used for any purpose, although
> acknowledgement of Google Books Ngram Viewer as the source, and inclusion
> of a link to http://books.google.com/ngrams, would be appreciated.

wordfreq also contains data derived from the following Creative Commons-licensed
sources:

- **The Leeds Internet Corpus**, from the University of Leeds Centre for
  Translation Studies (<http://corpus.leeds.ac.uk/list.html>)
- **Wikipedia**, the free encyclopedia (<http://www.wikipedia.org>)
- **ParaCrawl**, a multilingual Web crawl (<https://paracrawl.eu>)

It contains data from **OPUS OpenSubtitles 2018**
(<http://opus.nlpl.eu/OpenSubtitles.php>), whose data originates from the
OpenSubtitles project (<http://www.opensubtitles.org/>) and may be used with
attribution to OpenSubtitles.

It also draws on NewsCrawl 2014, GlobalVoices, OSCAR web text, Twitter and
Reddit, as described in wordfreq's README.

### SUBTLEX

The data includes material from the **SUBTLEX** word lists (SUBTLEX-US and
SUBTLEX-UK, among others), created by **Marc Brysbaert et al.** and available
at <http://crr.ugent.be/programs-data/subtitle-frequencies>.

**SUBTLEX is freely available data.** Robyn Speer obtained permission from
Marc Brysbaert to distribute it in wordfreq, to be used for any purpose, on
the conditions that wordfreq and code derived from it credit the SUBTLEX
authors, and that it remains clear that SUBTLEX is freely available data.
wordfreq-en-ts meets both conditions with this notice.

- Brysbaert, M. & New, B. (2009). Moving beyond Kucera and Francis: A critical
  evaluation of current word frequency norms and the introduction of a new and
  improved word frequency measure for American English. *Behavior Research
  Methods*, 41(4), 977–990.
- van Heuven, W. J., Mandera, P., Keuleers, E., & Brysbaert, M. (2014).
  SUBTLEX-UK: A new and improved word frequency database for British English.
  *The Quarterly Journal of Experimental Psychology*, 67(6), 1176–1190.

### Citing wordfreq

> Robyn Speer. (2022). rspeer/wordfreq: v3.0 (v3.0.2). Zenodo.
> <https://doi.org/10.5281/zenodo.7199437>

## Test fixtures

The test sentences in `test/fixtures.json` include excerpts from *Pride and
Prejudice* by Jane Austen and *The Adventures of Sherlock Holmes* by Arthur
Conan Doyle, which are in the public domain. Test files are not included in
the npm package.

## No legal advice

This notice records the licences as the author understands them. Get advice
from a qualified person before relying on it for a commercial release.
