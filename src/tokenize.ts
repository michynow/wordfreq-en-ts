// Port of wordfreq 3.1.1 `tokenize(text, "en")` and `lossy_tokenize(text, "en")`.
//
// Python: preprocess_text = NFC + str.casefold(); simple_tokenize = NFC, then
// TOKEN_RE.findall, then each token .strip("'").casefold(). TOKEN_RE (the
// `regex` module, V1|WORD) is an alternation tried at each code point:
//   1. [SPACELESS]+
//   2. @s \b
//   3. (?=[\w\p{So}]) (?!\w\w?'VOWEL) \X+? (?: @s? (?!\w) | \b )
//   4. \w\w?'
// \b is a UAX#29 word boundary and \X a UAX#29 extended grapheme cluster, as
// the `regex` module implements them. Intl.Segmenter (ICU) disagrees with it on
// Hangul, Thai/Lao, Devanagari and more, so both are implemented here over
// character classes generated from `regex` itself (src/breaks.ts).

import { CLASSES, RANGES } from "./breaks.js";
import { MULTI, RUNS } from "./casefold.js";

// ---- casefold --------------------------------------------------------------

let FOLD: Map<number, string> | undefined;

function foldTable(): Map<number, string> {
  if (FOLD) return FOLD;
  FOLD = new Map();
  for (const run of RUNS.split(";")) {
    const [start = 0, count = 0, step = 0, delta = 0] = run.split(",").map((x) => parseInt(x, 36));
    for (let i = 0, cp = start; i < count; i++, cp += step) FOLD.set(cp, String.fromCodePoint(cp + delta));
  }
  for (const m of MULTI.split(";")) {
    const i = m.indexOf(":");
    FOLD.set(parseInt(m.slice(0, i), 36), m.slice(i + 1));
  }
  return FOLD;
}

/** Python `str.casefold()`: full case folding, context-free (Unicode 16). */
export function casefold(s: string): string {
  if (!/[^\0-\x7f]/.test(s)) return s.toLowerCase(); // ASCII: only A-Z change
  const fold = foldTable();
  let out = "";
  for (const ch of s) out += fold.get(ch.codePointAt(0)!) ?? ch;
  return out;
}

// ---- character classes -----------------------------------------------------

// Word_Break values (order fixed by scripts/build_casefold.py).
const W_CR = 1, W_LF = 2, W_NL = 3, W_EXTEND = 4, W_ZWJ = 5, W_RI = 6, W_FORMAT = 7, W_KATA = 8,
  W_HEBREW = 9, W_ALETTER = 10, W_SQ = 11, W_DQ = 12, W_MIDNUMLET = 13, W_MIDLETTER = 14,
  W_MIDNUM = 15, W_NUMERIC = 16, W_ENL = 17, W_WSEG = 18;
// Grapheme_Cluster_Break values.
const G_CR = 1, G_LF = 2, G_CONTROL = 3, G_EXTEND = 4, G_ZWJ = 5, G_RI = 6, G_PREPEND = 7,
  G_SPACINGMARK = 8, G_L = 9, G_V = 10, G_T = 11, G_LV = 12, G_LVT = 13;
// Indic_Conjunct_Break values.
const I_LINKER = 1, I_CONSONANT = 2, I_EXTEND = 3;
// Flag bits.
const F_EXTPICT = 1, F_WORD = 2, F_SO = 4, F_SPACELESS = 8;

interface Table { starts: Uint32Array; ids: Uint8Array; wb: Uint8Array; gcb: Uint8Array; incb: Uint8Array; flags: Uint8Array }
let TABLE: Table | undefined;

function table(): Table {
  if (TABLE) return TABLE;
  const k = CLASSES.length / 7;
  const wb = new Uint8Array(k), gcb = new Uint8Array(k), incb = new Uint8Array(k), flags = new Uint8Array(k);
  for (let i = 0; i < k; i++) {
    const d = (j: number) => parseInt(CLASSES[i * 7 + j]!, 36);
    wb[i] = d(0);
    gcb[i] = d(1);
    incb[i] = d(2);
    flags[i] = d(3) * F_EXTPICT + d(4) * F_WORD + d(5) * F_SO + d(6) * F_SPACELESS;
  }
  const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-./:;<=>?@[]^_{|}~";
  const runs = RANGES.match(/[^a-z][a-z]*/g)!;
  const starts = new Uint32Array(runs.length), ids = new Uint8Array(runs.length);
  let cp = 0;
  runs.forEach((r, i) => {
    starts[i] = cp;
    ids[i] = ALPHA.indexOf(r[0]!);
    let len = 0;
    for (let j = 1; j < r.length; j++) len = len * 26 + r.charCodeAt(j) - 97;
    cp += len + 1;
  });
  return (TABLE = { starts, ids, wb, gcb, incb, flags });
}

function classOf(t: Table, cp: number): number {
  let lo = 0, hi = t.starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (t.starts[mid]! <= cp) lo = mid;
    else hi = mid - 1;
  }
  return t.ids[lo]!;
}

// ---- TOKEN_RE.findall ------------------------------------------------------

const VOWELS = new Set("AEHIOUYÁÉÍÓÚÀÈÌÒÙÂÊÎÔÛÅÏÖŒaehiouyáéíóúàèìòùâêîôûåïöœ");

function findall(text: string): string[] {
  const t = table();
  const ch = Array.from(text); // code points; lone surrogates stay single
  const n = ch.length;
  const W = new Uint8Array(n), G = new Uint8Array(n), I = new Uint8Array(n), F = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const cp = ch[i]!.codePointAt(0)!;
    const k = classOf(t, cp);
    W[i] = t.wb[k]!;
    G[i] = t.gcb[k]!;
    I[i] = t.incb[k]!;
    F[i] = t.flags[k]!;
    if (G[i] === G_LV && (cp - 0xac00) % 28 !== 0) G[i] = G_LVT;
  }
  // Lengths of Regional_Indicator runs ending at i, for WB15/16 (skipping
  // Extend/Format/ZWJ) and GB12/13, so long flag runs stay linear.
  const wRi = new Uint32Array(n), gRi = new Uint32Array(n);
  for (let i = 0, last = -1; i < n; i++) {
    if (G[i] === G_RI) gRi[i] = (i > 0 ? gRi[i - 1]! : 0) + 1;
    const w = W[i]!;
    if (w === W_EXTEND || w === W_FORMAT || w === W_ZWJ) continue;
    if (w === W_RI) wRi[i] = (last >= 0 ? wRi[last]! : 0) + 1;
    last = i;
  }
  const isW = (i: number) => i < n && (F[i]! & F_WORD) !== 0;
  const efz = (w: number) => w === W_EXTEND || w === W_FORMAT || w === W_ZWJ;
  const ahl = (w: number) => w === W_ALETTER || w === W_HEBREW;
  const midLetterQ = (w: number) => w === W_MIDLETTER || w === W_MIDNUMLET || w === W_SQ;
  const midNumQ = (w: number) => w === W_MIDNUM || w === W_MIDNUMLET || w === W_SQ;
  const nl = (w: number) => w === W_CR || w === W_LF || w === W_NL;
  const after = (i: number) => { // class of the next non-Extend/Format/ZWJ char after i
    for (i++; i < n && efz(W[i]!); i++);
    return i < n ? W[i]! : -1;
  };
  const before = (i: number) => { // index of the previous non-Extend/Format/ZWJ char before i
    for (i--; i >= 0 && efz(W[i]!); i--);
    return i;
  };

  // \b: UAX#29 word boundary between ch[i-1] and ch[i].
  const wordBoundary = (i: number): boolean => {
    if (i <= 0 || i >= n) return n > 0; // WB1, WB2
    const a = W[i - 1]!, b = W[i]!;
    if (a === W_CR && b === W_LF) return false; // WB3
    if (nl(a) || nl(b)) return true; // WB3a, WB3b
    if (a === W_ZWJ && F[i]! & F_EXTPICT) return false; // WB3c
    if (a === W_WSEG && b === W_WSEG) return false; // WB3d
    if (efz(b)) return false; // WB4
    let p = before(i);
    if (p < 0 || nl(W[p]!)) p = i - 1; // WB4 does not apply after sot / newlines
    const A = W[p]!;
    if (ahl(A) && ahl(b)) return false; // WB5
    if (ahl(A) && midLetterQ(b) && ahl(after(i))) return false; // WB6
    const pp = before(p);
    if (ahl(b) && midLetterQ(A) && pp >= 0 && ahl(W[pp]!)) return false; // WB7
    if (A === W_HEBREW && b === W_SQ) return false; // WB7a
    if (A === W_HEBREW && b === W_DQ && after(i) === W_HEBREW) return false; // WB7b
    if (b === W_HEBREW && A === W_DQ && pp >= 0 && W[pp] === W_HEBREW) return false; // WB7c
    if ((A === W_NUMERIC || ahl(A)) && b === W_NUMERIC) return false; // WB8, WB9
    if (A === W_NUMERIC && ahl(b)) return false; // WB10
    if (b === W_NUMERIC && midNumQ(A) && pp >= 0 && W[pp] === W_NUMERIC) return false; // WB11
    if (A === W_NUMERIC && midNumQ(b) && after(i) === W_NUMERIC) return false; // WB12
    if (A === W_KATA && b === W_KATA) return false; // WB13
    if ((ahl(A) || A === W_NUMERIC || A === W_KATA || A === W_ENL) && b === W_ENL) return false; // WB13a
    if (A === W_ENL && (ahl(b) || b === W_NUMERIC || b === W_KATA)) return false; // WB13b
    if (A === W_RI && b === W_RI) return wRi[p]! % 2 === 0; // WB15, WB16
    return true; // WB999
  };

  // UAX#29 extended grapheme cluster boundary between ch[i-1] and ch[i].
  const graphemeBoundary = (i: number): boolean => {
    if (i <= 0 || i >= n) return true;
    const a = G[i - 1]!, b = G[i]!;
    if (a === G_CR && b === G_LF) return false; // GB3
    if (a === G_CONTROL || a === G_CR || a === G_LF) return true; // GB4
    if (b === G_CONTROL || b === G_CR || b === G_LF) return true; // GB5
    if (a === G_L && (b === G_L || b === G_V || b === G_LV || b === G_LVT)) return false; // GB6
    if ((a === G_LV || a === G_V) && (b === G_V || b === G_T)) return false; // GB7
    if ((a === G_LVT || a === G_T) && b === G_T) return false; // GB8
    if (b === G_EXTEND || b === G_ZWJ || b === G_SPACINGMARK || a === G_PREPEND) return false; // GB9-9b
    if (I[i] === I_CONSONANT) { // GB9c, as `regex` does it: no leading Consonant required
      for (let j = i - 1; j >= 0 && (I[j] === I_EXTEND || I[j] === I_LINKER); j--) if (I[j] === I_LINKER) return false;
    }
    if (a === G_ZWJ && F[i]! & F_EXTPICT) { // GB11
      let j = i - 2;
      while (j >= 0 && G[j] === G_EXTEND) j--;
      if (j >= 0 && F[j]! & F_EXTPICT) return false;
    }
    if (a === G_RI && b === G_RI) return gRi[i - 1]! % 2 === 0; // GB12, GB13
    return true; // GB999
  };

  const out: string[] = [];
  const emit = (p: number, q: number) => out.push(ch.slice(p, q).join(""));
  let p = 0;
  while (p < n) {
    // Case 1: [SPACELESS]+
    if (F[p]! & F_SPACELESS) {
      let q = p + 1;
      while (q < n && F[q]! & F_SPACELESS) q++;
      emit(p, q);
      p = q;
      continue;
    }
    // Case 2: @s \b
    if (ch[p] === "@" && ch[p + 1] === "s" && wordBoundary(p + 2)) {
      emit(p, p + 2);
      p += 2;
      continue;
    }
    // Case 3
    const french = isW(p) && (
      (isW(p + 1) && ch[p + 2] === "'" && VOWELS.has(ch[p + 3]!)) ||
      (ch[p + 1] === "'" && VOWELS.has(ch[p + 2]!)));
    if (F[p]! & (F_WORD | F_SO) && !french) {
      let q = p;
      for (;;) {
        do q++; while (!graphemeBoundary(q)); // \X+? (lazily, one cluster at a time)
        if (ch[q] === "@") { // @s? (?!\w)
          if (ch[q + 1] === "s" ? !isW(q + 2) : !isW(q + 1)) {
            q += ch[q + 1] === "s" ? 2 : 1;
            break;
          }
        }
        if (wordBoundary(q)) break;
      }
      emit(p, q);
      p = q;
      continue;
    }
    // Case 4: \w\w?'
    if (isW(p)) {
      const len = isW(p + 1) && ch[p + 2] === "'" ? 3 : ch[p + 1] === "'" ? 2 : 0;
      if (len) {
        emit(p, p + len);
        p += len;
        continue;
      }
    }
    p++;
  }
  return out;
}

/** Python `wordfreq.tokenize(text, "en")`. */
export function tokenize(text: string): string[] {
  const s = casefold(text.normalize("NFC")).normalize("NFC");
  return findall(s).map((t) => casefold(t.replace(/^'+|'+$/g, "")));
}

/** Python `wordfreq.lossy_tokenize(text, "en")`: tokenize, then ftfy's uncurl_quotes. */
export function lossyTokenize(text: string): string[] {
  return tokenize(text).map((t) => t.replace(/[“-‟]/g, '"').replace(/[ʼ‘-‛]/g, "'"));
}
