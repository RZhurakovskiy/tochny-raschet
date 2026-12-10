import { describe, expect, test } from "vitest";
import { getRates } from "@/lib/calculators/rates";
import { calculateClampedSdz } from "@/lib/calculators/sdz";
import { calculateSickLeaveBenefit, getSickLeavePaymentRate } from "@/lib/calculators/bolnichnyy";
import { calculateChildCareSickLeaveBenefit } from "@/lib/calculators/bolnichnyy-po-uhodu";
import { calculateMaternityBenefit } from "@/lib/calculators/dekretnye";
import { calculateChildCareAllowance } from "@/lib/calculators/uhod-za-rebenkom";

const r2026 = getRates(2026);
const r2027 = getRates(2027);

describe("средний дневной заработок (ст. 14 закона № 255-ФЗ)", () => {
  test("в пределах минимума и максимума - доход / 730", () => {
    const result = calculateClampedSdz(1_800_000, r2026);
    expect(result.sdz).toBeCloseTo(2_465.75, 2);
    expect(result.cappedByMax).toBe(false);
    expect(result.raisedToMin).toBe(false);
  });

  test("ниже минимума поднимается до МРОТ × 24 / 730", () => {
    expect(calculateClampedSdz(0, r2026)).toMatchObject({ sdz: 890.73, raisedToMin: true });
    expect(calculateClampedSdz(0, r2027)).toMatchObject({ sdz: 951.29, raisedToMin: true });
  });

  test("выше максимума ограничивается предельными базами", () => {
    expect(calculateClampedSdz(6_000_000, r2026)).toMatchObject({
      sdz: 6_827.4,
      cappedByMax: true,
    });
    expect(calculateClampedSdz(6_000_000, r2027)).toMatchObject({
      sdz: 7_860.27,
      cappedByMax: true,
    });
  });

  test("граница: ровно на минимуме ограничение не срабатывает", () => {
    // 650 233 / 730 = 890,7301 - уже не ниже 890,73
    expect(calculateClampedSdz(650_233, r2026).raisedToMin).toBe(false);
  });
});

describe("больничный (ст. 7 закона № 255-ФЗ)", () => {
  test("процент по стажу на границах 5 и 8 лет", () => {
    expect(getSickLeavePaymentRate(0)).toBe(0.6);
    expect(getSickLeavePaymentRate(4.99)).toBe(0.6);
    expect(getSickLeavePaymentRate(5)).toBe(0.8);
    expect(getSickLeavePaymentRate(7.99)).toBe(0.8);
    expect(getSickLeavePaymentRate(8)).toBe(1);
  });

  test("пример со страницы: 1 800 000 ₽, стаж 6 лет, 7 дней", () => {
    // 2 465,7534 × 80% × 7 = 13 808,22
    expect(calculateSickLeaveBenefit(1_800_000, 6, 7, r2026).benefit).toBeCloseTo(13_808.22, 2);
  });

  test("минимум: 200 000 ₽, стаж 3 года, 10 дней", () => {
    // 890,73 × 60% × 10 = 5 344,38
    expect(calculateSickLeaveBenefit(200_000, 3, 10, r2026).benefit).toBeCloseTo(5_344.38, 2);
  });

  test("максимум: стаж 10 лет, 14 дней", () => {
    // 2026: 5 200 000 / 730 = 7 123 > 6 827,40 → 6 827,40 × 14 = 95 583,60
    expect(calculateSickLeaveBenefit(5_200_000, 10, 14, r2026).benefit).toBeCloseTo(95_583.6, 2);
    // 2027: потолок выше, 5 200 000 ₽ под него уже не попадает: 7 123,2877 × 14 = 99 726,03
    expect(calculateSickLeaveBenefit(5_200_000, 10, 14, r2027).benefit).toBeCloseTo(99_726.03, 2);
    // 6 000 000 / 730 = 8 219 > 7 860,27 → 7 860,27 × 14 = 110 043,78
    expect(calculateSickLeaveBenefit(6_000_000, 10, 14, r2027).benefit).toBeCloseTo(110_043.78, 2);
  });
});

describe("больничный по уходу за ребёнком (ст. 6-7 закона № 255-ФЗ)", () => {
  // Доход родителя 1 200 000 ₽ → средний заработок 1 643,8356 ₽ в день.
  test("ребёнок до 8 лет - 100% независимо от стажа", () => {
    const result = calculateChildCareSickLeaveBenefit(
      1_200_000,
      3,
      7,
      "under8",
      "outpatient",
      r2026,
    );
    expect(result.rate).toBe(1);
    expect(result.benefit).toBeCloseTo(11_506.85, 2); // 1 643,8356 × 7
  });

  test("8-15 лет амбулаторно: первые 10 дней по стажу, дальше 50%", () => {
    const result = calculateChildCareSickLeaveBenefit(
      1_200_000,
      6,
      15,
      "8to15",
      "outpatient",
      r2026,
    );
    expect(result.fullRateDays).toBe(10);
    expect(result.reducedRateDays).toBe(5);
    expect(result.benefit).toBeCloseTo(17_260.27, 2); // 1 643,8356 × (80% × 10 + 50% × 5)
  });

  test("8-15 лет в стационаре - весь срок по стажу", () => {
    const result = calculateChildCareSickLeaveBenefit(
      1_200_000,
      6,
      15,
      "8to15",
      "inpatient",
      r2026,
    );
    expect(result.reducedRateDays).toBe(0);
    expect(result.benefit).toBeCloseTo(19_726.03, 2); // 1 643,8356 × 80% × 15
  });

  test("15-18 лет - по стажу", () => {
    const result = calculateChildCareSickLeaveBenefit(
      1_200_000,
      9,
      10,
      "15to18",
      "inpatient",
      r2026,
    );
    expect(result.benefit).toBeCloseTo(16_438.36, 2); // 1 643,8356 × 100% × 10
  });
});

describe("декретные (ст. 10 закона № 255-ФЗ)", () => {
  test("дни отпуска по виду родов", () => {
    expect(calculateMaternityBenefit(1_800_000, "standard", r2026).days).toBe(140);
    expect(calculateMaternityBenefit(1_800_000, "complicated", r2026).days).toBe(156);
    expect(calculateMaternityBenefit(1_800_000, "multiple", r2026).days).toBe(194);
  });

  test("100% среднего заработка без учёта стажа", () => {
    // 2 465,7534 × 140 = 345 205,48
    expect(calculateMaternityBenefit(1_800_000, "standard", r2026).benefit).toBeCloseTo(
      345_205.48,
      2,
    );
  });

  test("минимум и максимум", () => {
    // 890,73 × 140 = 124 702,20; 6 827,40 × 194 = 1 324 515,60; 7 860,27 × 140 = 1 100 437,80
    expect(calculateMaternityBenefit(0, "standard", r2026).benefit).toBeCloseTo(124_702.2, 2);
    expect(calculateMaternityBenefit(9_000_000, "multiple", r2026).benefit).toBeCloseTo(
      1_324_515.6,
      2,
    );
    expect(calculateMaternityBenefit(9_000_000, "standard", r2027).benefit).toBeCloseTo(
      1_100_437.8,
      2,
    );
  });
});

describe("пособие по уходу за ребёнком до 1,5 лет (ст. 11.2 закона № 255-ФЗ)", () => {
  test("40% среднего заработка × 30,4", () => {
    // 2 465,7534 × 30,4 × 40% = 29 983,56
    expect(calculateChildCareAllowance(1_800_000, r2026).monthlyAllowance).toBeCloseTo(
      29_983.56,
      2,
    );
  });

  test("не меньше 40% МРОТ и не больше максимума года", () => {
    expect(calculateChildCareAllowance(0, r2026)).toMatchObject({
      monthlyAllowance: 10_837.2,
      raisedToMin: true,
    });
    expect(calculateChildCareAllowance(9_000_000, r2026)).toMatchObject({
      monthlyAllowance: 83_021.18,
      cappedByMax: true,
    });
    expect(calculateChildCareAllowance(9_000_000, r2027).monthlyAllowance).toBe(95_580.88);
  });
});
