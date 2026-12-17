import { describe, expect, it } from "vitest";
import small from "../src/data/small.js";
import large from "../src/data/large.js";
import fixtures from "./fixtures.json";

const cases = [
  { name: "small", data: small, lines: 600, words: 28_917, topN: fixtures.top.find((t) => t.list === "small" && t.n === 10 && !t.asciiOnly)! },
  { name: "large", data: large, lines: 800, words: 321_180, topN: fixtures.top.find((t) => t.list === "large" && t.n === 10 && !t.asciiOnly)! },
];

describe.each(cases)("$name data", ({ data, lines, words, topN }) => {
  const buckets = data.split("\n");

  it("has one line per centibel bucket", () => {
    expect(buckets).toHaveLength(lines);
  });

  it("starts at bucket 127 with 'the'", () => {
    expect(buckets.findIndex((b) => b !== "")).toBe(127);
    expect(buckets[127]!.split(" ")[0]).toBe("the");
  });

  it("has the expected words, none empty or duplicated", () => {
    const all = buckets.filter((b) => b !== "").flatMap((b) => b.split(" "));
    expect(all).toHaveLength(words);
    expect(all.every((w) => w !== "")).toBe(true);
    expect(new Set(all).size).toBe(words);
  });

  it("agrees with fixtures on the top of the list", () => {
    const head = buckets.filter((b) => b !== "").flatMap((b) => b.split(" ")).slice(0, 10);
    expect(head).toEqual(topN.result);
  });
});

it("fixtures are wordfreq 3.1.1", () => {
  expect(fixtures.version).toBe("wordfreq 3.1.1");
  expect(fixtures.cbFreq).toHaveLength(801);
});
