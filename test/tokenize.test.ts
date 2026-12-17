import { describe, expect, it } from "vitest";
import { casefold, lossyTokenize, tokenize } from "../src/tokenize.js";
import fixtures from "./fixtures.json";

describe("fixtures.tokens (Python wordfreq 3.1.1)", () => {
  it.each(["edge", "sentences"])("%s: 100% exact", (set) => {
    for (const r of fixtures.tokens.filter((r) => r.set === set)) {
      expect(tokenize(r.text), JSON.stringify(r.text)).toEqual(r.tokenize);
      expect(lossyTokenize(r.text), JSON.stringify(r.text)).toEqual(r.lossy);
    }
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
