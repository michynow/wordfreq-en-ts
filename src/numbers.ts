/**
 * Port of wordfreq/numbers.py: frequency estimates for digit sequences.
 * @module
 */

/** Thrown where Python would raise; public lookups turn it into NaN. */
export class PyError extends Error {}

const DIGIT_FREQS = [0.009, 0.3, 0.175, 0.124, 0.096, 0.078, 0.066, 0.057, 0.05, 0.045];
const YEAR_LOG_PEAK = -1.9185;
const NOT_YEAR_PROB = 0.1;
const REFERENCE_YEAR = 2019;
const PLATEAU_WIDTH = 20;

/**
 * First code point of every run of ten Unicode decimal digits (0..9) matched by `\d`
 * in Python's `regex` 2026.12.10 (Unicode 17). Hardcoded rather than `\p{Nd}` so the
 * result does not depend on the JS engine's Unicode version.
 */
const DIGIT_RUNS = [
  0x30, 0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xde6,
  0xe50, 0xed0, 0xf20, 0x1040, 0x1090, 0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80, 0x1a90, 0x1b50,
  0x1bb0, 0x1c40, 0x1c50, 0xa620, 0xa8d0, 0xa900, 0xa9d0, 0xa9f0, 0xaa50, 0xabf0, 0xff10, 0x104a0,
  0x10d30, 0x10d40, 0x11066, 0x110f0, 0x11136, 0x111d0, 0x112f0, 0x11450, 0x114d0, 0x11650,
  0x116c0, 0x116d0, 0x116da, 0x11730, 0x118e0, 0x11950, 0x11bf0, 0x11c50, 0x11d50, 0x11da0,
  0x11de0, 0x11f50, 0x16130, 0x16a60, 0x16ac0, 0x16b50, 0x16d70, 0x1ccf0, 0x1d7ce, 0x1d7d8,
  0x1d7e2, 0x1d7ec, 0x1d7f6, 0x1e140, 0x1e2f0, 0x1e4f0, 0x1e5f1, 0x1e950, 0x1fbf0,
];
/** Tolong Siki digits: `regex` matches them as `\d`, but Python 3.14's int() (Unicode 16) rejects them. */
const NO_INT_RUN = 0x11de0;

const D = DIGIT_RUNS.map((s) => `\\u{${s.toString(16)}}-\\u{${(s + 9).toString(16)}}`).join("");
const DIGIT_RE = new RegExp(`[${D}]`, "gu");
const MULTI_DIGIT_RE = new RegExp(`[${D}][${D}.,]+`, "gu");
const MULTI_DIGIT_START_RE = new RegExp(`^[${D}][${D}.,]+`, "u");
const PURE_DIGIT_RE = new RegExp(`[${D}]+`, "gu");

/** Python int() of a single digit character. */
function digitValue(ch: string | undefined): number {
  const cp = ch?.codePointAt(0) ?? -1;
  const start = DIGIT_RUNS.find((s) => cp >= s && cp <= s + 9);
  if (start === undefined || start === NO_INT_RUN) throw new PyError(`invalid literal for int(): ${ch}`);
  return cp - start;
}

/** Python int() of a string of digit characters (scripts may be mixed). */
function digitsValue(text: string): number {
  let n = 0;
  for (const ch of text) n = n * 10 + digitValue(ch);
  return n;
}

/** Estimate the frequency of a digit sequence according to Benford's law. */
export function benfordFreq(text: string): number {
  const chars = Array.from(text);
  const k = chars.length - 1;
  // Python: float / 10 ** k converts the exact int to the nearest double, raising past 1e308.
  if (k > 308) throw new PyError("int too large to convert to float");
  return DIGIT_FREQS[digitValue(chars[0])]! / Number(`1e${k}`);
}

/** Estimate the relative frequency of a 4-digit sequence representing a year. */
export function yearFreq(text: string): number {
  const year = digitsValue(text);
  let yearLogFreq: number;
  if (year <= REFERENCE_YEAR) yearLogFreq = YEAR_LOG_PEAK - 0.0083 * (REFERENCE_YEAR - year);
  else if (year <= REFERENCE_YEAR + PLATEAU_WIDTH) yearLogFreq = YEAR_LOG_PEAK;
  else yearLogFreq = YEAR_LOG_PEAK - 0.2 * (year - (REFERENCE_YEAR + PLATEAU_WIDTH));
  const yearProb = 10.0 ** yearLogFreq;
  const notYearProb = NOT_YEAR_PROB * benfordFreq(text);
  return yearProb + notYearProb;
}

/** Get the relative frequency of a string of digits, using wordfreq's estimates. */
export function digitFreq(text: string): number {
  let freq = 1.0;
  for (const [match] of text.matchAll(MULTI_DIGIT_RE)) {
    for (const [sub] of match.matchAll(PURE_DIGIT_RE)) {
      freq *= Array.from(sub).length === 4 ? yearFreq(sub) : benfordFreq(sub);
    }
  }
  return freq;
}

/** True iff the text *starts* with a multi-digit sequence (Python `re.match`). */
export function hasDigitSequence(text: string): boolean {
  return MULTI_DIGIT_START_RE.test(text);
}

/** Replace every digit inside multi-digit sequences with "0". */
export function smashNumbers(text: string): string {
  return text.replace(MULTI_DIGIT_RE, (m) => m.replace(DIGIT_RE, "0"));
}
