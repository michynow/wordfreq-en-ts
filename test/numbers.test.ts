import { describe, expect, it } from "vitest";
import { PyError, benfordFreq, digitFreq, hasDigitSequence, smashNumbers, yearFreq } from "../src/numbers.js";

// Captured from Python 3.14.4, regex 2026.12.10, wordfreq 3.1.1 on macOS.
// "ERR" = Python raised; null = not applicable.

/** Every run of ten code points matched by regex `\d`, with Python int() of each ("x" = ValueError). */
const PY_DIGIT_RUNS: [number, string][] = [
  [0x30, "0123456789"],
  [0x660, "0123456789"],
  [0x6f0, "0123456789"],
  [0x7c0, "0123456789"],
  [0x966, "0123456789"],
  [0x9e6, "0123456789"],
  [0xa66, "0123456789"],
  [0xae6, "0123456789"],
  [0xb66, "0123456789"],
  [0xbe6, "0123456789"],
  [0xc66, "0123456789"],
  [0xce6, "0123456789"],
  [0xd66, "0123456789"],
  [0xde6, "0123456789"],
  [0xe50, "0123456789"],
  [0xed0, "0123456789"],
  [0xf20, "0123456789"],
  [0x1040, "0123456789"],
  [0x1090, "0123456789"],
  [0x17e0, "0123456789"],
  [0x1810, "0123456789"],
  [0x1946, "0123456789"],
  [0x19d0, "0123456789"],
  [0x1a80, "0123456789"],
  [0x1a90, "0123456789"],
  [0x1b50, "0123456789"],
  [0x1bb0, "0123456789"],
  [0x1c40, "0123456789"],
  [0x1c50, "0123456789"],
  [0xa620, "0123456789"],
  [0xa8d0, "0123456789"],
  [0xa900, "0123456789"],
  [0xa9d0, "0123456789"],
  [0xa9f0, "0123456789"],
  [0xaa50, "0123456789"],
  [0xabf0, "0123456789"],
  [0xff10, "0123456789"],
  [0x104a0, "0123456789"],
  [0x10d30, "0123456789"],
  [0x10d40, "0123456789"],
  [0x11066, "0123456789"],
  [0x110f0, "0123456789"],
  [0x11136, "0123456789"],
  [0x111d0, "0123456789"],
  [0x112f0, "0123456789"],
  [0x11450, "0123456789"],
  [0x114d0, "0123456789"],
  [0x11650, "0123456789"],
  [0x116c0, "0123456789"],
  [0x116d0, "0123456789"],
  [0x116da, "0123456789"],
  [0x11730, "0123456789"],
  [0x118e0, "0123456789"],
  [0x11950, "0123456789"],
  [0x11bf0, "0123456789"],
  [0x11c50, "0123456789"],
  [0x11d50, "0123456789"],
  [0x11da0, "0123456789"],
  [0x11de0, "xxxxxxxxxx"],
  [0x11f50, "0123456789"],
  [0x16130, "0123456789"],
  [0x16a60, "0123456789"],
  [0x16ac0, "0123456789"],
  [0x16b50, "0123456789"],
  [0x16d70, "0123456789"],
  [0x1ccf0, "0123456789"],
  [0x1d7ce, "0123456789"],
  [0x1d7d8, "0123456789"],
  [0x1d7e2, "0123456789"],
  [0x1d7ec, "0123456789"],
  [0x1d7f6, "0123456789"],
  [0x1e140, "0123456789"],
  [0x1e2f0, "0123456789"],
  [0x1e4f0, "0123456789"],
  [0x1e5f1, "0123456789"],
  [0x1e950, "0123456789"],
  [0x1fbf0, "0123456789"],
];

type Expected = number | "ERR";
/** [text, benford_freq, year_freq (4 chars only), digit_freq, has_digit_sequence, smash_numbers] */
const PY_CASES: [string, Expected, Expected | null, Expected, boolean, string][] = [
  ["0", 0.009, null, 1.0, false, "0"],
  ["1", 0.3, null, 1.0, false, "1"],
  ["9", 0.045, null, 1.0, false, "9"],
  ["12", 0.03, null, 0.03, true, "00"],
  ["007", 8.999999999999999e-05, null, 8.999999999999999e-05, true, "000"],
  ["1234", 0.0003, 3.0003681289736422e-05, 3.0003681289736422e-05, true, "0000"],
  ["1985", 0.0003, 0.00632941180548558, 0.00632941180548558, true, "0000"],
  ["2019", 0.000175, 0.012081740881970011, 0.012081740881970011, true, "0000"],
  ["2020", 0.000175, 0.012081740881970011, 0.012081740881970011, true, "0000"],
  ["2039", 0.000175, 0.012081740881970011, 0.012081740881970011, true, "0000"],
  ["2040", 0.000175, 0.007629521390057183, 0.007629521390057183, true, "0000"],
  ["2100", 0.000175, 1.7500000007612023e-05, 1.7500000007612023e-05, true, "0000"],
  ["0000", 8.999999999999999e-06, 9.000000000002107e-07, 9.000000000002107e-07, true, "0000"],
  ["9999", 4.4999999999999996e-05, 4.5e-06, 4.5e-06, true, "0000"],
  ["99999", 4.5e-06, null, 4.5e-06, true, "00000"],
  ["1,000", 2.9999999999999997e-05, null, 2.6999999999999996e-05, true, "0,000"],
  ["3.14", 0.000124, "ERR", 0.0037199999999999998, true, "0.00"],
  ["12.5,3", 3e-06, null, 0.00029016000000000003, true, "00.0,0"],
  ["a1b22c333", "ERR", null, 2.17e-05, false, "a1b00c000"],
  ["\u0662\u0660\u0662\u0662", 0.000175, 0.012081740881970011, 0.012081740881970011, true, "0000"],
  ["\u0967\u096f\u096a\u096d", 0.0003, 0.003077193266663111, 0.003077193266663111, true, "0000"],
  ["\uff12\uff10\uff12\uff12", 0.000175, 0.012081740881970011, 0.012081740881970011, true, "0000"],
  ["\ud835\udfcf\ud835\udfd7\ud835\udfd6\ud835\udfd3", 0.0003, 0.00632941180548558, 0.00632941180548558, true, "0000"],
  ["1\u06698\uff15", 0.0003, 0.00632941180548558, 0.00632941180548558, true, "0000"],
  ["\ud807\udde1\ud807\udde2", "ERR", null, "ERR", true, "00"],
  ["\ud807\udde1", "ERR", null, 1.0, false, "\ud807\udde1"],
  ["1" + "2".repeat(308), 3e-309, null, 3e-309, true, "0".repeat(309)],
  ["1" + "2".repeat(309), "ERR", null, "ERR", true, "0".repeat(310)],
  ["2".repeat(400), "ERR", null, "ERR", true, "0".repeat(400)],
  ["x123", "ERR", "ERR", 0.003, false, "x000"],
  ["12x", 0.003, null, 0.03, true, "00x"],
  ["1.", 0.03, null, 0.3, true, "0."],
  [".12", "ERR", null, 0.03, false, ".00"],
  ["1,", 0.03, null, 0.3, true, "0,"],
  [",1", "ERR", null, 1.0, false, ",1"],
  ["abc", "ERR", null, 1.0, false, "abc"],
  ["", "ERR", null, 1.0, false, ""],
  ["1 2", 0.003, null, 1.0, false, "1 2"],
  ["1,,,2", 2.9999999999999997e-05, null, 0.0525, true, "0,,,0"],
  ["\u0661,\u0662", 0.003, null, 0.0525, true, "0,0"],
];

const DIGIT_FREQS = [0.009, 0.3, 0.175, 0.124, 0.096, 0.078, 0.066, 0.057, 0.05, 0.045];

function call(f: (s: string) => number, s: string): Expected {
  try {
    return f(s);
  } catch (e) {
    if (e instanceof PyError) return "ERR";
    throw e;
  }
}

describe("digits", () => {
  it("gives every Python \\d character its Python int() value", () => {
    expect(PY_DIGIT_RUNS).toHaveLength(77);
    for (const [start, values] of PY_DIGIT_RUNS) {
      for (let i = 0; i < 10; i++) {
        const ch = String.fromCodePoint(start + i);
        const v = values[i]!;
        expect(call(benfordFreq, ch), ch).toBe(v === "x" ? "ERR" : DIGIT_FREQS[Number(v)]);
        expect(smashNumbers(ch + ch)).toBe("00");
      }
    }
  });

  it("treats no other code point as a digit", () => {
    const digits = new Set(PY_DIGIT_RUNS.flatMap(([s]) => Array.from({ length: 10 }, (_, i) => s + i)));
    let others = 0;
    for (let cp = 0; cp < 0x110000; cp++) {
      if (digits.has(cp) || (cp >= 0xd800 && cp <= 0xdfff)) continue;
      const ch = String.fromCodePoint(cp);
      if (hasDigitSequence(ch + ch)) others++;
    }
    expect(others).toBe(0);
  });
});

describe.each(PY_CASES)("%j", (text, benford, year, digit, hasSeq, smashed) => {
  it("matches Python", () => {
    expect(call(benfordFreq, text)).toBe(benford);
    if (year !== null) expect(call(yearFreq, text)).toBe(year);
    expect(call(digitFreq, text)).toBe(digit);
    expect(hasDigitSequence(text)).toBe(hasSeq);
    expect(smashNumbers(text)).toBe(smashed);
  });
});

describe("yearFreq", () => {
  it("matches Python's piecewise curve for sample years", () => {
    // Python: year_freq("%04d" % y)
    expect(yearFreq("0001")).toBe(9.000000000002147e-07);
    expect(yearFreq("1922")).toBe(0.001919731054431676);
    expect(yearFreq("2022")).toBe(0.012081740881970011);
    expect(yearFreq("2500")).toBe(1.7500000000000002e-05);
  });
});
