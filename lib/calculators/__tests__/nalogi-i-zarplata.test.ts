import { describe, expect, test } from "vitest";
import { getRates } from "@/lib/calculators/rates";
import { calculateAnnualNdfl } from "@/lib/calculators/ndfl";
import { calculateGrossFromNet } from "@/lib/calculators/oklad-iz-zarplaty";
import { calculateAlimony } from "@/lib/calculators/alimenty";
import {
  calculateChildDeductionSavings,
  calculateMonthlyDeductionAmount,
} from "@/lib/calculators/detskie-vychety";
import { calculateTrudVsSamozanyatost } from "@/lib/calculators/trud-vs-samozanyatost";
import {
  calculateAdjustedPeriodDays,
  calculateAverageDailyEarnings,
  calculateVacationPay,
} from "@/lib/calculators/otpusknye";
import {
  calculateCompensationDays,
  calculateVacationCompensation,
} from "@/lib/calculators/kompensaciya-otpuska";
import { calculateSeveranceBenefit } from "@/lib/calculators/vykhodnoe-posobie";
import { addMonths, calculateFullMonthsBetweenDates } from "@/lib/calculators/date-utils";

describe("НДФЛ по прогрессивной шкале (ст. 224 НК РФ)", () => {
  test("до 2,4 млн ₽ - 13%", () => {
    expect(calculateAnnualNdfl(1_200_000).totalTax).toBeCloseTo(156_000, 2);
    expect(calculateAnnualNdfl(2_400_000).totalTax).toBeCloseTo(312_000, 2);
  });

  test("повышенная ставка только с части сверх порога", () => {
    // 2 400 000 × 13% + 600 000 × 15% = 402 000 (пример из FAQ страницы)
    expect(calculateAnnualNdfl(3_000_000).totalTax).toBeCloseTo(402_000, 2);
    // 312 000 + 2 600 000 × 15% + 1 000 000 × 18% = 882 000
    expect(calculateAnnualNdfl(6_000_000).totalTax).toBeCloseTo(882_000, 2);
  });

  test("все пять ступеней", () => {
    // 312 000 + 390 000 + 15 000 000 × 18% + 30 000 000 × 20% + 10 000 000 × 22% = 11 602 000
    const result = calculateAnnualNdfl(60_000_000);
    expect(result.totalTax).toBeCloseTo(11_602_000, 2);
    expect(result.segments.map((segment) => segment.rate)).toEqual([0.13, 0.15, 0.18, 0.2, 0.22]);
  });

  test("нулевой и отрицательный доход - налога нет", () => {
    expect(calculateAnnualNdfl(0).totalTax).toBe(0);
    expect(calculateAnnualNdfl(-1000).totalTax).toBe(0);
  });
});

describe("оклад по сумме на руки", () => {
  test("до 2,4 млн ₽ в год - сумма на руки / 0,87", () => {
    // 100 000 ₽ на руки в месяц: 1 200 000 / 0,87 = 1 379 310,34 в год (114 942,53 в месяц)
    expect(calculateGrossFromNet(1_200_000).requiredGrossAnnual).toBeCloseTo(1_379_310.34, 2);
  });

  test("обратный расчёт сходится с прямым на всех ступенях шкалы", () => {
    for (const net of [500_000, 2_088_000, 2_500_000, 10_000_000, 30_000_000, 80_000_000]) {
      const { requiredGrossAnnual } = calculateGrossFromNet(net);
      expect(calculateAnnualNdfl(requiredGrossAnnual).netAnnualIncome).toBeCloseTo(net, 2);
    }
  });
});

describe("алименты (ст. 81 СК РФ) - от дохода после НДФЛ", () => {
  // 80 000 ₽ до налога → 69 600 ₽ после 13%
  test.each([
    ["one", 17_400], // 1/4
    ["two", 23_200], // 1/3
    ["threeOrMore", 34_800], // 1/2
  ] as const)("%s", (children, expected) => {
    expect(calculateAlimony(80_000, children).alimony).toBeCloseTo(expected, 2);
  });
});

describe("вычет на детей (ст. 218 НК РФ)", () => {
  test("сумма вычета по очерёдности детей и за инвалидность", () => {
    expect(calculateMonthlyDeductionAmount(1, 0)).toBe(1_400);
    expect(calculateMonthlyDeductionAmount(2, 0)).toBe(4_200); // 1 400 + 2 800
    expect(calculateMonthlyDeductionAmount(3, 0)).toBe(10_200); // + 6 000
    expect(calculateMonthlyDeductionAmount(4, 0)).toBe(16_200); // + 6 000
    expect(calculateMonthlyDeductionAmount(3, 1)).toBe(22_200); // + 12 000 за ребёнка-инвалида
  });

  test("вычет до месяца, в котором доход с начала года превысил 450 000 ₽", () => {
    // 50 000 ₽: за 9 месяцев ровно 450 000 - не превышен, вычет 9 месяцев
    expect(calculateChildDeductionSavings(50_000, 2, 0, false)).toMatchObject({
      monthsWithDeduction: 9,
      annualDeductionTotal: 37_800, // 4 200 × 9
    });
    expect(calculateChildDeductionSavings(50_000, 2, 0, false).annualSavings).toBeCloseTo(4_914, 2);
    // 60 000 ₽: 7 месяцев = 420 000, в 8-м уже 480 000
    expect(calculateChildDeductionSavings(60_000, 1, 0, false).monthsWithDeduction).toBe(7);
    // доход выше лимита уже в первом месяце - вычета нет
    expect(calculateChildDeductionSavings(450_001, 1, 0, false).monthsWithDeduction).toBe(0);
  });

  test("двойной вычет единственному родителю", () => {
    expect(calculateChildDeductionSavings(40_000, 1, 0, true).monthlyDeduction).toBe(2_800);
  });
});

describe("трудовой договор или самозанятость", () => {
  test("100 000 ₽ в месяц от физлиц, страхование больничных на 35 000 ₽", () => {
    const result = calculateTrudVsSamozanyatost(100_000, "individuals", "low", getRates(2026));
    expect(result.employmentNetMonthly).toBeCloseTo(87_000, 2); // НДФЛ 13%
    expect(result.selfEmployedNetMonthly).toBeCloseTo(96_000, 2); // НПД 4%
    // 96 000 − 71 525,52 / 12 − 1 344 = 88 695,54
    expect(result.selfEmployedNetWithParityMonthly).toBeCloseTo(88_695.54, 2);
  });

  test("оплаты от компаний - НПД 6%", () => {
    const result = calculateTrudVsSamozanyatost(100_000, "businesses", "high", getRates(2026));
    expect(result.selfEmployedTaxMonthly).toBeCloseTo(6_000, 2);
    expect(result.monthlySickLeaveContribution).toBe(1_920);
  });
});

describe("отпускные (ПП РФ № 540)", () => {
  test("средний дневной заработок = доход / 12 / 29,3", () => {
    // 1 200 000 / 12 / 29,3 = 3 412,9693
    expect(calculateAverageDailyEarnings(1_200_000)).toBeCloseTo(3_412.97, 2);
    expect(calculateVacationPay(1_200_000, 14).gross).toBeCloseTo(47_781.57, 2);
  });

  test("неполный месяц: 29,3 / дней в месяце × отработанные дни", () => {
    // 29,3 × 11 + 29,3 / 30 × 15 = 322,3 + 14,65 = 336,95
    expect(calculateAdjustedPeriodDays(11, 30, 15)).toBeCloseTo(336.95, 2);
  });
});

describe("компенсация за неиспользованный отпуск (ст. 127 ТК РФ)", () => {
  test("2,33 дня за каждый полный месяц", () => {
    expect(calculateCompensationDays(12, 0)).toBeCloseTo(28, 2);
    expect(calculateCompensationDays(6, 0)).toBeCloseTo(14, 2);
    expect(calculateCompensationDays(12, 14)).toBeCloseTo(14, 2);
    expect(calculateCompensationDays(3, 28)).toBe(0); // отгулял больше заработанного
  });

  test("сумма = средний дневной заработок × дни", () => {
    // 3 412,9693 × 28 = 95 563,14
    expect(calculateVacationCompensation(1_200_000, 12, 0).gross).toBeCloseTo(95_563.14, 2);
  });

  test("полные месяцы: остаток от 15 дней округляется до месяца", () => {
    const start = new Date(2026, 0, 1);
    expect(calculateFullMonthsBetweenDates(start, new Date(2026, 6, 15))).toBe(6); // 14 дней
    expect(calculateFullMonthsBetweenDates(start, new Date(2026, 6, 16))).toBe(7); // 15 дней
  });

  test("добавление месяцев не перескакивает через короткий месяц", () => {
    expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 28));
  });
});

describe("выходное пособие (ст. 178 ТК РФ)", () => {
  test("средний месячный заработок за 1-3 месяца", () => {
    expect(calculateSeveranceBenefit(1_200_000, false, false).benefit).toBeCloseTo(100_000, 2);
    expect(calculateSeveranceBenefit(1_200_000, true, false).benefit).toBeCloseTo(200_000, 2);
    expect(calculateSeveranceBenefit(1_200_000, true, true).benefit).toBeCloseTo(300_000, 2);
  });
});
