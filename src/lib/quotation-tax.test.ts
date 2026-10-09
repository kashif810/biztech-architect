import { describe, expect, test } from "bun:test";
import { quotationTaxSummary } from "./quotation-tax";

describe("quotation tax breakdown", () => {
  test("10% line tax remains visible when the document default is zero", () => {
    expect(quotationTaxSummary([{ amount: 220000, tax_rate: 10 }], 0)).toEqual([{ rate: 10, amount: 22000 }]);
  });
  test("18% hardware tax is reported separately", () => {
    expect(quotationTaxSummary([{ amount: 1000, tax_rate: 18 }], 0)).toEqual([{ rate: 18, amount: 180 }]);
  });
  test("5% services tax falls back to the document rate", () => {
    expect(quotationTaxSummary([{ amount: 1000, tax_rate: null }], 5)).toEqual([{ rate: 5, amount: 50 }]);
  });
  test("mixed tax rates are grouped without merging GST and PRA", () => {
    expect(quotationTaxSummary([{ amount: 1000, tax_rate: 5 }, { amount: 1000, tax_rate: 10 }, { amount: 500, tax_rate: 10 }, { amount: 1000, tax_rate: 18 }], 0)).toEqual([{ rate: 5, amount: 50 }, { rate: 10, amount: 150 }, { rate: 18, amount: 180 }]);
  });
});