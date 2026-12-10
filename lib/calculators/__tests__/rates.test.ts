import { afterEach, describe, expect, test, vi } from "vitest";
import {
  getMoscowYear,
  getRates,
  getRatesYear,
  isRatesYearKnown,
  LAST_RATES_YEAR,
} from "@/lib/calculators/rates";
import { getContentModifiedAt } from "@/lib/content-dates";

/*
 * Эталоны - официальные значения СФР, посчитанные вручную от МРОТ и предельных баз:
 * 2026: МРОТ 27 093 ₽, базы 2024 и 2025 - 2 225 000 и 2 759 000 ₽.
 * 2027: МРОТ 28 935 ₽ (закон № 357-ФЗ), базы 2025 и 2026 - 2 759 000 и 2 979 000 ₽.
 */
describe("годовые значения", () => {
  test("2026 год", () => {
    const r = getRates(2026);
    expect(r.sdzIncomeYears).toEqual([2024, 2025]);
    expect(r.mrot).toBe(27_093);
    expect(r.minSdz).toBe(890.73); // 27 093 × 24 / 730 = 890,7287…
    expect(r.maxSdz).toBe(6_827.4); // (2 225 000 + 2 759 000) / 730 = 6 827,397…
    expect(r.minChildCareAllowance).toBe(10_837.2); // 27 093 × 40%
    expect(r.maxChildCareAllowance).toBe(83_021.18); // 6 827,40 × 30,4 × 40%
    expect(r.voluntaryPensionAnnual).toBe(71_525.52); // 27 093 × 22% × 12
    expect(r.voluntaryPensionPoints).toBe(1.09); // (71 525,52 × 16/22) / (2 979 000 × 16%) × 10
    expect(r.utilityPenaltyKeyRateCap).toBe(0.095); // ПП РФ № 329, до 01.01.2027
  });

  test("2027 год", () => {
    const r = getRates(2027);
    expect(r.sdzIncomeYears).toEqual([2025, 2026]);
    expect(r.mrot).toBe(28_935);
    expect(r.minSdz).toBe(951.29); // 28 935 × 24 / 730 = 951,2876…
    expect(r.maxSdz).toBe(7_860.27); // (2 759 000 + 2 979 000) / 730 = 7 860,2739…
    expect(r.minChildCareAllowance).toBe(11_574); // 28 935 × 40%
    expect(r.maxChildCareAllowance).toBe(95_580.88); // 7 860,27 × 30,4 × 40%
    expect(r.voluntaryPensionAnnual).toBe(76_388.4); // 28 935 × 22% × 12
    expect(r.voluntaryPensionPoints).toBe(1.05); // (76 388,40 × 16/22) / (3 311 000 × 16%) × 10
    expect(r.utilityPenaltyKeyRateCap).toBeNull(); // льгота 9,5% не продлена
  });
});

describe("выбор года по дате", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("новый год наступает в полночь по Москве, а не по UTC", () => {
    expect(getMoscowYear(new Date("2026-12-31T20:59:59Z"))).toBe(2026); // 23:59:59 МСК
    expect(getMoscowYear(new Date("2026-12-31T21:00:00Z"))).toBe(2027); // 00:00:00 МСК
    expect(getRatesYear(new Date("2026-12-31T21:00:00Z"))).toBe(2027);
  });

  test("год ограничен известными значениями", () => {
    expect(getRatesYear(new Date("2025-06-01T00:00:00Z"))).toBe(2026);
    expect(getRatesYear(new Date("2030-06-01T00:00:00Z"))).toBe(LAST_RATES_YEAR);
    expect(isRatesYearKnown(new Date("2027-06-01T00:00:00Z"))).toBe(true);
    expect(isRatesYearKnown(new Date(`${LAST_RATES_YEAR + 1}-06-01T00:00:00Z`))).toBe(false);
  });

  test("RATES_YEAR задаёт год принудительно", () => {
    vi.stubEnv("RATES_YEAR", "2027");
    expect(getRatesYear(new Date("2026-06-01T00:00:00Z"))).toBe(2027);
  });

  test("дата обновления не раньше начала расчётного года", () => {
    vi.stubEnv("RATES_YEAR", "2027");
    expect(getContentModifiedAt("2026-12-10")).toBe("2027-01-01");
    expect(getContentModifiedAt("2027-03-15")).toBe("2027-03-15");
  });
});
