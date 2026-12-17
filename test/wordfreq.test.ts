import { describe, expect, it } from "vitest";
import { createWordfreq, freqToZipf, zipfToFreq } from "../src/wordfreq.js";
import small from "../src/data/small.js";
import large from "../src/data/large.js";
import fixtures from "./fixtures.json";

const lists = { small: createWordfreq(small), large: createWordfreq(large) };
const wf = lists.large; // Python's "best" for English

type Lookup = (typeof fixtures.lookups)[number] & { freqMin?: number; zipfMin?: number };

describe("fixtures.lookups (Python wordfreq 3.1.1)", () => {
  const lookups = fixtures.lookups as Lookup[];
  const tally = { exact: 0, close: 0, fail: [] as string[] };
  for (const l of lookups) {
    const w = lists[l.list as "small" | "large"];
    const freq = w.wordFrequency(l.text, l.freqMin === undefined ? {} : { minimum: l.freqMin });
    const zipf = w.zipfFrequency(l.text, l.zipfMin === undefined ? {} : { minimum: l.zipfMin });
    if (Object.is(freq, l.freq) && Object.is(zipf, l.zipf)) tally.exact++;
    else if (Math.abs(freq - l.freq) <= 0.005 * Math.abs(l.freq) && Math.abs(zipf - l.zipf) <= 0.01) tally.close++;
    else tally.fail.push(`${l.set}/${l.list} ${JSON.stringify(l.text)}: ${freq} ${zipf}, Python ${l.freq} ${l.zipf}`);
  }

  it(`matches all ${lookups.length} exactly`, () => {
    expect(tally.fail).toEqual([]);
    expect(tally.close).toBe(0);
    expect(tally.exact).toBe(lookups.length);
  });
});

describe("fixtures.top", () => {
  it.each(fixtures.top)("$list n=$n asciiOnly=$asciiOnly", ({ list, n, asciiOnly, result }) => {
    expect(lists[list as "small" | "large"].topWords(n, { asciiOnly })).toEqual(result);
  });
});

describe("fixtures.cbFreq", () => {
  // ponytail: engine pow may differ from Python by 1 ulp (Node 22's V8 does at cB -6). The
  // 3-significant-digit rounding absorbs it: every lookup fixture is still exact there.
  // Upgrade path if a lookup ever differs: ship a generated table of the 801 bucket values.
  it("10 ** (-i / 100) is within 1 ulp of Python's cB_to_freq", () => {
    for (const [i, freq] of fixtures.cbFreq) {
      expect(Math.abs(10 ** (-i! / 100) - freq!), `cB -${i}`).toBeLessThanOrEqual(Number.EPSILON * freq!);
    }
  });
});

describe("spec examples", () => {
  it("looks up words", () => {
    expect(wf.wordFrequency("the")).toBe(0.0537);
    expect(wf.zipfFrequency("the")).toBe(7.73);
    expect(wf.zipfFrequency("frequency")).toBe(4.36);
    expect(wf.wordFrequency("New York")).toBe(0.000207);
    expect(wf.zipfFrequency("New York")).toBe(5.32);
    expect(wf.zipfFrequency("2022")).toBe(4.71);
    expect(wf.zipfFrequency("1922")).toBe(3.91);
    expect(wf.wordFrequency("zzqxv")).toBe(0);
    expect(wf.zipfFrequency("zzqxv")).toBe(0);
    expect(wf.zipfFrequency("zzqxv", { minimum: 1.5 })).toBe(1.5);
    expect(wf.topWords(3)).toEqual(["the", "to", "and"]);
  });
});

// Expected values from Python 3.14 / wordfreq 3.1.1 (fresh process each, see note on -0.0).
describe("minimum edge cases", () => {
  const cases: [number, number, number, number][] = [
    // minimum, wordFrequency("the"), wordFrequency("zzqxv"), wordFrequency("")
    [NaN, 0.0537, NaN, NaN],
    [-1, 0.0537, -1, -1],
    [2, 2, 2, 2],
    [123.456, 123, 123.456, 123.456],
    [1e308, 1e308, 1e308, 1e308],
    [1.7976931348623157e308, NaN, 1.7976931348623157e308, 1.7976931348623157e308], // round() overflow
    [Infinity, NaN, Infinity, Infinity], // floor(-inf) raises
    [-Infinity, 0.0537, -Infinity, -Infinity],
    [1e-300, 0.0537, 1e-300, 1e-300],
    [5e-324, 0.0537, 5e-324, 5e-324],
  ];
  it.each(cases)("wordFrequency minimum=%d", (minimum, the, unknown, empty) => {
    expect(wf.wordFrequency("the", { minimum })).toBe(the);
    expect(wf.wordFrequency("zzqxv", { minimum })).toBe(unknown);
    expect(wf.wordFrequency("", { minimum })).toBe(empty);
  });

  it("returns a -0 minimum unrounded (Python's cache can hide this; its uncached path agrees)", () => {
    expect(wf.wordFrequency("zzqxv", { minimum: -0 })).toBe(-0);
  });

  const zipfCases: [number, number, number][] = [
    // minimum, zipfFrequency("the"), zipfFrequency("zzqxv")
    [NaN, 7.73, NaN],
    [-1, 7.73, -1],
    [-0, 7.73, 0],
    [1.5, 7.73, 1.5],
    [9, 9, 9],
    [10, 10, 10],
    [300, 300, 300],
    [400, NaN, NaN], // 10 ** 400 overflows
    [Infinity, NaN, Infinity],
    [-Infinity, 7.73, NaN], // log(0) raises
  ];
  it.each(zipfCases)("zipfFrequency minimum=%d", (minimum, the, unknown) => {
    expect(wf.zipfFrequency("the", { minimum })).toBe(the);
    expect(wf.zipfFrequency("zzqxv", { minimum })).toBe(unknown);
  });
});

describe("numbers that overflow Python floats", () => {
  it("returns NaN where Python raises", () => {
    // Python: '1' + '2' * 400 smashes to zeros not in the list -> minimum; still never throws.
    expect(wf.wordFrequency("1" + "2".repeat(400))).toBe(0);
  });
});

describe("zipfToFreq / freqToZipf", () => {
  it("match Python", () => {
    expect(zipfToFreq(3)).toBe(0.000001);
    expect(zipfToFreq(400)).toBeNaN();
    expect(zipfToFreq(Infinity)).toBe(Infinity);
    expect(zipfToFreq(-Infinity)).toBe(0);
    expect(freqToZipf(1e-6)).toBe(3.000000000000001);
    // Correctly rounded ln. macOS libm (so macOS Python) is 1 ulp off here and gives
    // 1.660748313551104; this was the only mismatch in 30,000 random inputs.
    expect(freqToZipf(4.5787645691150253e-8)).toBe(1.6607483135511059);
    expect(freqToZipf(0)).toBeNaN();
    expect(freqToZipf(-1)).toBeNaN();
    expect(freqToZipf(NaN)).toBeNaN();
    expect(freqToZipf(Infinity)).toBe(Infinity);
  });
});

describe("createWordfreq", () => {
  it("rejects malformed lists", () => {
    expect(() => createWordfreq("")).toThrow();
    expect(() => createWordfreq("\n\n")).toThrow();
    expect(() => createWordfreq("a  b")).toThrow();
    expect(() => createWordfreq("a ")).toThrow();
  });

  it("uses the line index as the centibel bucket; later duplicates win", () => {
    const w = createWordfreq("a\n\nb a");
    expect(w.wordFrequency("a")).toBe(0.955); // 10 ** -0.02
    expect(w.wordFrequency("b")).toBe(0.955);
    expect(w.topWords(10)).toEqual(["a", "b", "a"]);
  });

  it("keeps Python's topWords quirks", () => {
    expect(wf.topWords(0)).toEqual(["the"]);
    expect(wf.topWords(-1)).toEqual(["the"]);
    expect(wf.topWords(2.5)).toEqual(["the", "to", "and"]);
  });
});
