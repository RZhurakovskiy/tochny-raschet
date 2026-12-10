import { describe, expect, test } from "vitest";
import { calculatePropertyDeduction } from "@/lib/calculators/imushchestvennyy-vychet";

const base = { publicFunds: 0, previouslyUsed: 0, mortgageInterest: 0 };

describe("имущественный вычет (ст. 220 НК РФ)", () => {
  test("квартира дороже 2 млн ₽: вычет 2 млн, возврат 260 000 ₽ за 2 года", () => {
    // доход 1 200 000 ₽ в год: 1 200 000 в первый год, 800 000 во второй
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 6_000_000,
      annualIncome: 1_200_000,
    });
    expect(result.propertyBase).toBe(2_000_000);
    expect(result.costAboveLimit).toBe(4_000_000);
    expect(result.years.map((y) => y.propertyClaimed)).toEqual([1_200_000, 800_000]);
    expect(result.totalRefund).toBeCloseTo(260_000, 2);
  });

  test("дешёвая квартира: остаток лимита переносится на другое жильё", () => {
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 1_500_000,
      annualIncome: 2_000_000,
    });
    expect(result.propertyBase).toBe(1_500_000);
    expect(result.limitLeftForFuture).toBe(500_000);
    expect(result.totalRefund).toBeCloseTo(195_000, 2); // 1 500 000 × 13%
  });

  test("маткапитал и уже использованный лимит уменьшают базу", () => {
    // 3 000 000 − 700 000 маткапитала = 2 300 000; лимит 2 000 000 − 1 500 000 = 500 000
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 3_000_000,
      publicFunds: 700_000,
      previouslyUsed: 1_500_000,
      annualIncome: 1_000_000,
    });
    expect(result.ownCost).toBe(2_300_000);
    expect(result.propertyBase).toBe(500_000);
    expect(result.totalRefund).toBeCloseTo(65_000, 2);
  });

  test("проценты: лимит 3 млн ₽, заявляются после основного вычета", () => {
    // доход 2 000 000: год 1 - 2 000 000 основного; год 2 - 2 000 000 процентов; год 3 - 1 000 000
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 5_000_000,
      mortgageInterest: 3_500_000,
      annualIncome: 2_000_000,
    });
    expect(result.interestBase).toBe(3_000_000);
    expect(result.interestAboveLimit).toBe(500_000);
    expect(result.years).toHaveLength(3);
    expect(result.propertyRefund).toBeCloseTo(260_000, 2);
    expect(result.interestRefund).toBeCloseTo(390_000, 2);
  });

  test("основной вычет и проценты в одном году", () => {
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 2_000_000,
      mortgageInterest: 500_000,
      annualIncome: 3_000_000,
    });
    expect(result.years).toEqual([
      expect.objectContaining({ propertyClaimed: 2_000_000, interestClaimed: 500_000 }),
    ]);
  });

  test("доход выше 2,4 млн ₽: вычет снимает налог по 15%", () => {
    // доход 5 000 000: налог 312 000 + 2 600 000 × 15% = 702 000;
    // после вычета доход 3 000 000, налог 312 000 + 600 000 × 15% = 402 000 → возврат 300 000
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 2_000_000,
      annualIncome: 5_000_000,
    });
    expect(result.totalRefund).toBeCloseTo(300_000, 2);
  });

  test("без дохода вернуть нечего", () => {
    const result = calculatePropertyDeduction({
      ...base,
      propertyCost: 3_000_000,
      annualIncome: 0,
    });
    expect(result.totalRefund).toBe(0);
    expect(result.years).toHaveLength(0);
  });
});
