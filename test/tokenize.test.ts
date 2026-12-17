import { describe, expect, it } from "vitest";
import { casefold, lossyTokenize, tokenize } from "../src/tokenize.js";
import fixtures from "./fixtures.json";

describe("fixtures.tokens (Python wordfreq 3.1.1)", () => {
  const rows = fixtures.tokens;
  const misses = (set: string) =>
    rows
      .filter((r) => r.set === set)
      .filter((r) => JSON.stringify([tokenize(r.text), lossyTokenize(r.text)]) !== JSON.stringify([r.tokenize, r.lossy]));

  it("edge: 100% exact", () => {
    for (const r of rows.filter((r) => r.set === "edge")) {
      expect(tokenize(r.text), JSON.stringify(r.text)).toEqual(r.tokenize);
      expect(lossyTokenize(r.text), JSON.stringify(r.text)).toEqual(r.lossy);
    }
  });

  it("sentences: >= 99% exact", () => {
    const total = rows.filter((r) => r.set === "sentences").length;
    const bad = misses("sentences");
    for (const r of bad) console.log("mismatch", JSON.stringify(r.text), r.tokenize, tokenize(r.text));
    expect(total).toBeGreaterThan(0);
    expect(1 - bad.length / total).toBeGreaterThanOrEqual(0.99);
  });
});

describe("tokenize", () => {
  it("keeps curly apostrophes until lossyTokenize", () => {
    expect(tokenize("Y’all")).toEqual(["y’all"]);
    expect(lossyTokenize("Y’all “quoted”")).toEqual(["y'all", "quoted"]);
  });

  it("never throws", () => {
    for (const s of ["", "\ud800", "\udfff\ud800x", "🇺".repeat(10001), "a" + "́".repeat(10000), "@s".repeat(5000)])
      expect(() => lossyTokenize(s)).not.toThrow();
  });
});

describe("casefold (Python str.casefold)", () => {
  it("handles full and special folds", () => {
    expect(casefold("ﬁſµßẞİΣςŉᏸꭰ ABC")).toBe("fisμssssi̇σσʼnᏰᎠ abc");
  });
});
