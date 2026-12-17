/**
 * Port of the English lookup functions of wordfreq/__init__.py (wordfreq 3.1.1).
 * @module
 */
import { PyError, digitFreq, hasDigitSequence, smashNumbers } from "./numbers.js";
import { lossyTokenize } from "./tokenize.js";

/** Options for {@link Wordfreq.wordFrequency} and {@link Wordfreq.zipfFrequency}. */
export interface LookupOptions {
  /**
   * Lowest value to return, on the same scale as the result. Default 0.
   * Returned as-is (unrounded) for text with no tokens or with any unknown token.
   */
  minimum?: number;
}

/** Options for {@link Wordfreq.topWords}. */
export interface TopWordsOptions {
  /** Only include words whose characters are all in the range U+0000..U+007E. Default false. */
  asciiOnly?: boolean;
}

/** Frequency lookups over one wordlist, as returned by {@link createWordfreq}. */
export interface Wordfreq {
  /**
   * Frequency of `text` as a proportion between 0 and 1, rounded to 3 significant digits,
   * like Python's `word_frequency(text, "en", minimum=minimum)`.
   *
   * Text that tokenizes to several tokens combines them as `1 / f = 1 / f1 + 1 / f2 + ...`.
   * Multi-digit numbers are estimated (years and Benford's law). Never throws: where
   * Python would raise, returns NaN.
   *
   * @example wf.wordFrequency("the") // 0.0537
   */
  wordFrequency(text: string, options?: LookupOptions): number;
  /**
   * Frequency of `text` on the Zipf scale (log10 of occurrences per billion words),
   * rounded to 2 decimals, like Python's `zipf_frequency(text, "en", minimum=minimum)`.
   * Unknown words return `minimum` (default 0). Never throws: where Python would raise,
   * returns NaN.
   *
   * @example wf.zipfFrequency("the") // 7.73
   */
  zipfFrequency(text: string, options?: LookupOptions): number;
  /**
   * The `n` most frequent words, like Python's `top_n_list("en", n, ascii_only=...)`.
   * Words starting with a multi-digit sequence are skipped. Python quirk kept: the list
   * always holds at least one word, and non-integer `n` rounds up (`n = 0` gives 1 word).
   *
   * @example wf.topWords(3) // ["the", "to", "and"]
   */
  topWords(n: number, options?: TopWordsOptions): string[];
}

/**
 * Build a {@link Wordfreq} from a wordlist string: one line per centibel bucket `i`
 * (frequency `10 ** (-i / 100)`), words separated by single spaces, blank lines for
 * empty buckets. Use the default export of `wordfreq-en-ts/small` or `wordfreq-en-ts/large`.
 *
 * @throws Error if a line has an empty word (double, leading or trailing space) or the
 * list has no words.
 *
 * @example
 * import { createWordfreq } from "wordfreq-en-ts";
 * import large from "wordfreq-en-ts/large";
 * const wf = createWordfreq(large);
 */
export function createWordfreq(wordlist: string): Wordfreq {
  const buckets = new Map<string, number>();
  const ordered: string[] = [];
  wordlist.split("\n").forEach((line, i) => {
    if (line === "") return;
    for (const word of line.split(" ")) {
      if (word === "") throw new Error(`Malformed wordlist: empty word on line ${i + 1}`);
      buckets.set(word, i);
      ordered.push(word);
    }
  });
  if (ordered.length === 0) throw new Error("Malformed wordlist: no words");

  function wordFrequency(text: string, minimum: number): number {
    const tokens = lossyTokenize(text);
    if (tokens.length === 0) return minimum;
    let oneOverResult = 0.0;
    for (const token of tokens) {
      const smashed = smashNumbers(token);
      const bucket = buckets.get(smashed);
      if (bucket === undefined) return minimum;
      let freq = 10 ** (-bucket / 100);
      if (smashed !== token) freq *= digitFreq(token);
      if (freq === 0) throw new PyError("float division by zero");
      oneOverResult += 1.0 / freq;
    }
    const freq = 1.0 / oneOverResult;
    const unrounded = minimum > freq ? minimum : freq; // Python max(freq, minimum)
    if (unrounded === 0) return 0.0;
    const leadingZeroes = pyFloor(-pyLog10(unrounded));
    return pyRound(unrounded, leadingZeroes + 3);
  }

  return {
    wordFrequency: (text, options) => catchNaN(() => wordFrequency(text, options?.minimum ?? 0.0)),
    zipfFrequency: (text, options) =>
      catchNaN(() => {
        const freqMin = zipfToFreqPy(options?.minimum ?? 0.0);
        return pyRound(freqToZipfPy(wordFrequency(text, freqMin)), 2);
      }),
    topWords(n, options) {
      const asciiOnly = options?.asciiOnly ?? false;
      const results: string[] = [];
      for (const word of ordered) {
        if (!asciiOnly || /^[\0-~]*$/.test(word)) {
          if (!hasDigitSequence(word)) {
            results.push(word);
            if (results.length >= n) break;
          }
        }
      }
      return results;
    },
  };
}

/**
 * Convert a Zipf value to a frequency proportion: `10 ** zipf / 1e9`.
 * Returns NaN where Python raises (overflow, e.g. `zipf > 317`).
 *
 * @example zipfToFreq(3) // 0.000001
 */
export function zipfToFreq(zipf: number): number {
  return catchNaN(() => zipfToFreqPy(zipf));
}

/**
 * Convert a frequency proportion to the Zipf scale: Python's `math.log(freq, 10) + 9`
 * (natural-log ratio, correctly rounded like CPython's libm). Returns NaN where Python
 * raises (`freq <= 0`).
 *
 * @example freqToZipf(1e-6) // 3.000000000000001
 */
export function freqToZipf(freq: number): number {
  return catchNaN(() => freqToZipfPy(freq));
}

function zipfToFreqPy(zipf: number): number {
  const p = 10 ** zipf;
  if (p === Infinity && Number.isFinite(zipf)) throw new PyError("(34, 'Result too large')");
  return p / 1e9;
}

function freqToZipfPy(freq: number): number {
  return pyLog10(freq) + 9;
}

function catchNaN(f: () => number): number {
  try {
    return f();
  } catch (e) {
    if (e instanceof PyError) return NaN;
    throw e;
  }
}

/** Python math.floor: raises on NaN / infinity. */
function pyFloor(x: number): number {
  if (!Number.isFinite(x)) throw new PyError("cannot convert float to integer");
  return Math.floor(x);
}

/** Python math.log(x, 10) = ln(x) / ln(10), with a correctly rounded ln. */
function pyLog10(x: number): number {
  if (Number.isNaN(x) || x === Infinity) return x;
  if (x <= 0) throw new PyError("math domain error");
  return lnCR(x) / Math.LN10;
}

// --- exact float helpers (BigInt) -------------------------------------------

const f64 = new Float64Array(1);
const u64 = new BigUint64Array(f64.buffer);

/** |x| = m * 2 ** e exactly, for finite x. */
function decompose(x: number): [bigint, number] {
  f64[0] = Math.abs(x);
  const bits = u64[0]!;
  const be = Number(bits >> 52n);
  const frac = bits & 0xfffffffffffffn;
  return be === 0 ? [frac, -1074] : [frac | (1n << 52n), be - 1075];
}

const bitLen = (n: bigint): number => n.toString(2).length;

/** Nearest double (ties to even) to p / q for positive BigInts; Infinity on overflow. */
function ratioToDouble(p: bigint, q: bigint): number {
  let e = bitLen(p) - bitLen(q) - 53; // p / q / 2 ** e lies in (2 ** 52, 2 ** 54)
  const num = e < 0 ? p << BigInt(-e) : p;
  let den = e > 0 ? q << BigInt(e) : q;
  if (num >= den << 53n) {
    den <<= 1n;
    e++;
  }
  if (e < -1074) {
    den <<= BigInt(-1074 - e);
    e = -1074;
  }
  let m = num / den;
  const r2 = (num % den) * 2n;
  if (r2 > den || (r2 === den && (m & 1n) === 1n)) m++;
  return Number(m) * 2 ** e;
}

/**
 * Python's round(x, ndigits) for floats: exact value rounded half-to-even at `ndigits`
 * decimal places, then correctly rounded back to a double.
 */
function pyRound(x: number, ndigits: number): number {
  if (!Number.isFinite(x) || x === 0 || ndigits > 323) return x;
  if (ndigits < -308) return 0.0 * x;
  const [m, e] = decompose(x);
  const p10 = 10n ** BigInt(Math.abs(ndigits));
  let num = e >= 0 ? m << BigInt(e) : m;
  let den = e < 0 ? 1n << BigInt(-e) : 1n;
  if (ndigits >= 0) num *= p10;
  else den *= p10;
  let q = num / den;
  const r2 = (num % den) * 2n;
  if (r2 > den || (r2 === den && (q & 1n) === 1n)) q++;
  const sign = x < 0 ? -1 : 1;
  if (q === 0n) return sign * 0;
  const r = ndigits >= 0 ? ratioToDouble(q, p10) : ratioToDouble(q * p10, 1n);
  if (r === Infinity) throw new PyError("rounded value too large to represent");
  return sign * r;
}

const P = 200n; // fixed-point bits for lnCR
const ONE = 1n << P;

/** atanh(num / den) * 2 ** P, for 0 <= num / den < 0.35. */
function atanhFixed(num: bigint, den: bigint): bigint {
  const t = (num << P) / den;
  const t2 = (t * t) >> P;
  let term = t;
  let sum = t;
  for (let k = 3n; term !== 0n; k += 2n) {
    term = (term * t2) >> P;
    sum += term / k;
  }
  return sum;
}

const LN2 = 2n * atanhFixed(1n, 3n);

/**
 * Correctly rounded natural log of a positive finite double. CPython calls the platform
 * libm, which is correctly rounded (or nearly) on macOS and glibc; V8's Math.log is off by
 * one ulp for about 2% of inputs, which would leak into freqToZipf and rounding.
 */
function lnCR(x: number): number {
  if (x === 1) return 0;
  const [m, e] = decompose(x);
  const bl = bitLen(m);
  // x = f * 2 ** k with f = m / 2 ** (bl - 1) in [1, 2); move f into [sqrt(1/2), sqrt(2)).
  let k = BigInt(e + bl - 1);
  let base = 1n << BigInt(bl - 1);
  if (m * m > 2n * base * base) {
    base <<= 1n;
    k++;
  }
  // ln f = 2 atanh((f - 1) / (f + 1))
  const d = m - base;
  const lnF = (d < 0n ? -2n : 2n) * atanhFixed(d < 0n ? -d : d, m + base);
  const v = k * LN2 + lnF;
  const r = ratioToDouble(v < 0n ? -v : v, ONE);
  return v < 0n ? -r : r;
}
