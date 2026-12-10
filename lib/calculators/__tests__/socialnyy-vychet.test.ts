import { describe, expect, test } from "vitest";
import { calculateSocialDeduction } from "@/lib/calculators/socialnyy-vychet";
import { calculateSalaryDelayCompensation, countOverdueDays } from "@/lib/calculators/peni";

const none = {
  treatment: 0,
  expensiveTreatment: 0,
  ownEducation: 0,
  sport: 0,
  otherInCommonLimit: 0,
  childEducation: 0,
  childrenCount: 0,
};

describe("социальный вычет (ст. 219 НК РФ)", () => {
  test("лечение и обучение сверх общего лимита: вычет 150 000 ₽, возврат 19 500 ₽", () => {
    // 100 000 + 80 000 = 180 000 > 150 000; 150 000 × 13% = 19 500
    const r = calculateSocialDeduction({
      ...none,
      annualIncome: 1_200_000,
      treatment: 100_000,
      ownEducation: 80_000,
    });
    expect(r.commonDeduction).toBe(150_000);
    expect(r.aboveLimits).toBe(30_000);
    expect(r.refund).toBeCloseTo(19_500, 2);
  });

  test("обучение двух детей: лимит 110 000 ₽ на каждого, отдельно от общего", () => {
    // лимит 220 000; 220 000 + 50 000 лечения = 270 000 × 13% = 35 100
    const r = calculateSocialDeduction({
      ...none,
      annualIncome: 1_200_000,
      treatment: 50_000,
      childEducation: 250_000,
      childrenCount: 2,
    });
    expect(r.childLimit).toBe(220_000);
    expect(r.childDeduction).toBe(220_000);
    expect(r.aboveLimits).toBe(30_000);
    expect(r.refund).toBeCloseTo(35_100, 2);
  });

  test("дорогостоящее лечение без лимита, но не больше годового НДФЛ", () => {
    // доход 600 000, НДФЛ 78 000; вычет 1 000 000 > дохода → вернётся весь налог, 400 000 сгорит
    const r = calculateSocialDeduction({
      ...none,
      annualIncome: 600_000,
      expensiveTreatment: 1_000_000,
    });
    expect(r.usedDeduction).toBe(600_000);
    expect(r.lostDeduction).toBe(400_000);
    expect(r.refund).toBeCloseTo(78_000, 2);
    expect(r.refund).toBeCloseTo(r.taxPaid, 2);
  });

  test("доход выше 2,4 млн ₽: вычет снимает налог по 15%", () => {
    // НДФЛ с 3 000 000 = 312 000 + 90 000; с 2 850 000 = 312 000 + 67 500; разница 22 500
    const r = calculateSocialDeduction({ ...none, annualIncome: 3_000_000, sport: 200_000 });
    expect(r.commonDeduction).toBe(150_000);
    expect(r.refund).toBeCloseTo(22_500, 2);
  });

  test("без расходов возврата нет", () => {
    expect(calculateSocialDeduction({ ...none, annualIncome: 1_000_000 }).refund).toBe(0);
  });
});

describe("компенсация за задержку зарплаты (ст. 236 ТК РФ)", () => {
  test("50 000 ₽ на 30 дней при ставке 14%: 1/150 → 1 400 ₽", () => {
    // 50 000 × 14% × 30 / 150 = 1 400
    expect(calculateSalaryDelayCompensation(50_000, 30, 0.14)).toBeCloseTo(1_400, 2);
  });

  test("договор с 1/100 ставки: 2 100 ₽", () => {
    expect(calculateSalaryDelayCompensation(50_000, 30, 0.14, 100)).toBeCloseTo(2_100, 2);
  });

  test("дни: со следующего дня после срока по день выплаты включительно", () => {
    // срок 10 ноября, выплата 10 декабря - с 11.11 по 10.12 = 30 дней
    expect(countOverdueDays("2026-11-10", "2026-12-10")).toBe(30);
  });

  test("выплата в срок - компенсации нет", () => {
    expect(calculateSalaryDelayCompensation(50_000, 0, 0.14)).toBe(0);
    expect(calculateSalaryDelayCompensation(0, 30, 0.14)).toBe(0);
  });
});
