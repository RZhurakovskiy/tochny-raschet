import { describe, expect, test } from "vitest";
import { calculateTaxPenalty, calculateUtilityPenalty } from "@/lib/calculators/peni";
import { calculateFineWithDiscount } from "@/lib/calculators/shtraf-gibdd";
import {
  calculateMoneyEnforcementFee,
  calculateNonMoneyEnforcementFee,
} from "@/lib/calculators/ispolnitelskiy-sbor";
import {
  calculateAnnuityPayment,
  calculateDeductionForSpouse,
  calculateMonthlyRate,
  calculateMonthsToPayOff,
  simulateExtraPayment,
} from "@/lib/calculators/ipoteka";

describe("пеня по налогам для физлиц (ст. 75 НК РФ)", () => {
  test("долг × 1/300 ставки × дни", () => {
    // 20 000 × 14% / 300 × 100 = 933,33
    expect(calculateTaxPenalty(20_000, 100, 0.14)).toBeCloseTo(933.33, 2);
  });
});

describe("пеня за ЖКХ (ст. 155 ЖК РФ)", () => {
  test("пример со страницы: 10 000 ₽, 120 дней, потолок 9,5%", () => {
    const result = calculateUtilityPenalty(10_000, 120, 0.14, 0.095);
    expect(result.effectiveKeyRate).toBe(0.095);
    expect(result.rateCapped).toBe(true);
    expect(result.penaltyAtOneThreeHundredth).toBeCloseTo(190, 2); // 10 000 × 9,5% / 300 × 60
    expect(result.penaltyAtOneHundredThirtieth).toBeCloseTo(219.23, 2); // 10 000 × 9,5% / 130 × 30
    expect(result.totalPenalty).toBeCloseTo(409.23, 2);
  });

  test("с 2027 года без потолка - по текущей ставке", () => {
    const result = calculateUtilityPenalty(10_000, 120, 0.14, null);
    expect(result.rateCapped).toBe(false);
    expect(result.totalPenalty).toBeCloseTo(603.08, 2); // 280 + 323,08
  });

  test("ставка ниже потолка берётся как есть", () => {
    expect(calculateUtilityPenalty(10_000, 60, 0.075, 0.095)).toMatchObject({
      effectiveKeyRate: 0.075,
      rateCapped: false,
    });
  });

  test("границы периодов: 30, 31, 90 и 91 день", () => {
    expect(calculateUtilityPenalty(10_000, 30, 0.095, 0.095).totalPenalty).toBe(0);
    expect(calculateUtilityPenalty(10_000, 31, 0.095, 0.095)).toMatchObject({
      daysAtOneThreeHundredth: 1,
      daysAtOneHundredThirtieth: 0,
    });
    expect(calculateUtilityPenalty(10_000, 90, 0.095, 0.095)).toMatchObject({
      daysAtOneThreeHundredth: 60,
      daysAtOneHundredThirtieth: 0,
    });
    expect(calculateUtilityPenalty(10_000, 91, 0.095, 0.095)).toMatchObject({
      daysAtOneThreeHundredth: 60,
      daysAtOneHundredThirtieth: 1,
    });
  });
});

describe("штраф ГИБДД (ч. 1.3 ст. 32.2 КоАП РФ)", () => {
  test("скидка 25% в течение 30 дней", () => {
    expect(calculateFineWithDiscount(1_000, 10, false)).toMatchObject({
      discountEligible: true,
      amountDue: 750,
      daysLeft: 20,
    });
    expect(calculateFineWithDiscount(1_000, 30, false).discountEligible).toBe(true);
    expect(calculateFineWithDiscount(1_000, 31, false)).toMatchObject({
      discountEligible: false,
      amountDue: 1_000,
    });
  });

  test("для исключённых нарушений скидки нет", () => {
    expect(calculateFineWithDiscount(1_000, 5, true).amountDue).toBe(1_000);
  });
});

describe("исполнительский сбор (ст. 112 закона № 229-ФЗ)", () => {
  test("12% от долга", () => {
    expect(calculateMoneyEnforcementFee(100_000, "individual").fee).toBeCloseTo(12_000, 2);
  });

  test("не меньше 2 000 ₽ для граждан и 20 000 ₽ для организаций", () => {
    expect(calculateMoneyEnforcementFee(10_000, "individual")).toMatchObject({
      fee: 2_000,
      flooredByMin: true,
    });
    expect(calculateMoneyEnforcementFee(100_000, "legalEntity")).toMatchObject({
      fee: 20_000,
      flooredByMin: true,
    });
  });

  test("суд может уменьшить не больше чем на четверть", () => {
    expect(
      calculateMoneyEnforcementFee(100_000, "individual").feeAfterMaxCourtReduction,
    ).toBeCloseTo(9_000, 2);
  });

  test("неимущественные требования - фиксированно", () => {
    expect(calculateNonMoneyEnforcementFee("individual").fee).toBe(10_000);
    expect(calculateNonMoneyEnforcementFee("legalEntity").fee).toBe(100_000);
  });
});

describe("ипотека", () => {
  const rate = calculateMonthlyRate(12); // 1% в месяц

  test("аннуитетный платёж", () => {
    // 3 000 000 ₽ под 12% на 20 лет: 33 032,58 ₽ (сверено моделированием графика - долг
    // гасится ровно за 240 месяцев)
    expect(calculateAnnuityPayment(3_000_000, rate, 240)).toBeCloseTo(33_032.58, 2);
    expect(calculateAnnuityPayment(120_000, 0, 12)).toBe(10_000);
  });

  test("срок по платежу - обратная операция к платежу", () => {
    const payment = calculateAnnuityPayment(3_000_000, rate, 240);
    expect(calculateMonthsToPayOff(3_000_000, rate, payment)).toBe(240);
    // платёж меньше процентов за месяц - долг не гасится никогда
    expect(calculateMonthsToPayOff(3_000_000, rate, 30_000)).toBe(Infinity);
  });

  test("досрочное погашение: сокращение срока выгоднее уменьшения платежа", () => {
    const term = simulateExtraPayment(3_000_000, 12, 240, 500_000, "reduceTerm");
    const payment = simulateExtraPayment(3_000_000, 12, 240, 500_000, "reducePayment");
    expect(term.newMonths).toBeLessThan(240);
    expect(payment.newMonthlyPayment).toBeLessThan(33_032.58);
    expect(term.interestSaved).toBeGreaterThan(payment.interestSaved);
  });

  test("сокращение срока: переплата совпадает с помесячным графиком, последний платёж неполный", () => {
    // Моделируем график вручную: каждый месяц проценты на остаток, платёж - аннуитет,
    // последний - только остаток с процентами.
    const r = calculateMonthlyRate(18);
    const payment = calculateAnnuityPayment(5_000_000, r, 180);
    let balance = 5_000_000 - 960_000;
    let paid = 0;
    while (balance > 0.005) {
      const due = balance * (1 + r);
      const pay = Math.min(payment, due);
      paid += pay;
      balance = due - pay;
    }
    const sim = simulateExtraPayment(5_000_000, 18, 180, 960_000, "reduceTerm");
    expect(sim.totalInterestNew).toBeCloseTo(paid - 4_040_000, 2);
  });

  test("сокращение срока: экономия не уменьшается с ростом доплаты", () => {
    // Раньше внутри одного срока экономия падала на сумму каждого шага ползунка - «пила».
    let previous = -1;
    for (let extra = 0; extra <= 5_000_000; extra += 10_000) {
      const { interestSaved } = simulateExtraPayment(5_000_000, 18, 180, extra, "reduceTerm");
      expect(interestSaved).toBeGreaterThanOrEqual(previous);
      previous = interestSaved;
    }
  });

  test("досрочный платёж на весь долг закрывает кредит", () => {
    expect(simulateExtraPayment(1_000_000, 12, 120, 1_000_000, "reduceTerm")).toMatchObject({
      payoffComplete: true,
      newMonths: 0,
    });
  });

  test("вычет по процентам: база до 3 млн ₽, возврат 13%", () => {
    const result = calculateDeductionForSpouse(3_500_000, 2_000_000);
    expect(result.claimableInterest).toBe(3_000_000);
    expect(result.wastedInterest).toBe(500_000);
    expect(result.years).toBe(2); // 2 000 000 в первый год, 1 000 000 во второй
    expect(result.totalRefund).toBeCloseTo(390_000, 2);
  });
});
