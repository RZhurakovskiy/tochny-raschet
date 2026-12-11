import { describe, expect, test } from "vitest";
import { addYearsIso, calculateSaleTax } from "@/lib/calculators/nalog-s-prodazhi";
import { calculateCourtFee, propertyClaimFee } from "@/lib/calculators/gosposhlina";

const sale = {
  salePrice: 6_000_000,
  cadastralValue: 0,
  purchaseCost: 0,
  ownedSince: "2023-03-01",
  saleDate: "2026-12-10",
  shortTerm: false,
};

describe("налог с продажи жилья (ст. 217.1, 220 НК РФ)", () => {
  test("срок: 3 или 5 лет с даты регистрации, 29 февраля - на 28-е", () => {
    expect(addYearsIso("2021-03-01", 5)).toBe("2026-03-01");
    expect(addYearsIso("2024-02-29", 3)).toBe("2027-02-28");
  });

  test("владели дольше минимального срока - налога нет", () => {
    const r = calculateSaleTax({ ...sale, ownedSince: "2021-03-01" });
    expect(r.exempt).toBe(true);
    // ровно в день окончания срока - уже без налога
    expect(calculateSaleTax({ ...sale, ownedSince: "2021-12-10" }).exempt).toBe(true);
    expect(calculateSaleTax({ ...sale, ownedSince: "2021-12-11" }).exempt).toBe(false);
  });

  test("единственное жильё: хватает 3 лет", () => {
    expect(calculateSaleTax({ ...sale, shortTerm: true }).exempt).toBe(true);
  });

  test("без документов о покупке: вычет 1 млн, 13% с 5 млн по шкале 13/15%", () => {
    // база 5 000 000: 2 400 000 × 13% + 2 600 000 × 15% = 312 000 + 390 000 = 702 000
    const r = calculateSaleTax(sale);
    if (r.exempt) throw new Error("ожидали налог");
    expect(r.deductionKind).toBe("standard");
    expect(r.base).toBe(5_000_000);
    expect(r.tax).toBeCloseTo(702_000, 2);
  });

  test("расходы на покупку больше 1 млн - вычитаются они", () => {
    // 6 000 000 − 5 500 000 = 500 000 × 13% = 65 000
    const r = calculateSaleTax({ ...sale, purchaseCost: 5_500_000 });
    if (r.exempt) throw new Error("ожидали налог");
    expect(r.deductionKind).toBe("expenses");
    expect(r.tax).toBeCloseTo(65_000, 2);
  });

  test("цена ниже 70% кадастровой - доход считают от кадастра", () => {
    // 0,7 × 10 000 000 = 7 000 000 > 6 000 000; 7 000 000 − 6 000 000 расходов = 1 000 000 × 13%
    const r = calculateSaleTax({ ...sale, cadastralValue: 10_000_000, purchaseCost: 6_000_000 });
    if (r.exempt) throw new Error("ожидали налог");
    expect(r.cadastralApplied).toBe(true);
    expect(r.income).toBe(7_000_000);
    expect(r.tax).toBeCloseTo(130_000, 2);
  });

  test("продали дешевле 1 млн или в убыток - налог 0", () => {
    const r = calculateSaleTax({ ...sale, salePrice: 900_000 });
    if (r.exempt) throw new Error("ожидали расчёт");
    expect(r.tax).toBe(0);
  });
});

describe("госпошлина в суд общей юрисдикции (ст. 333.19 НК РФ)", () => {
  test("ступени шкалы", () => {
    expect(propertyClaimFee(50_000)).toBe(4_000);
    expect(propertyClaimFee(100_000)).toBe(4_000);
    expect(propertyClaimFee(200_000)).toBeCloseTo(7_000, 2); // 4 000 + 3% × 100 000
    expect(propertyClaimFee(600_000)).toBeCloseTo(17_000, 2); // 15 000 + 2% × 100 000
    expect(propertyClaimFee(2_000_000)).toBeCloseTo(35_000, 2); // 25 000 + 1% × 1 000 000
    expect(propertyClaimFee(10_000_000)).toBeCloseTo(87_000, 2); // 80 000 + 0,35% × 2 000 000
  });

  test("потолок 900 000 ₽", () => {
    // 314 000 + 0,15% × 400 000 000 = 914 000 → 900 000
    expect(propertyClaimFee(500_000_000)).toBe(900_000);
  });

  test("судебный приказ - половина", () => {
    expect(calculateCourtFee(200_000, "none", true).fee).toBeCloseTo(3_500, 2);
  });

  test("трудовой спор и алименты - без пошлины", () => {
    expect(calculateCourtFee(300_000, "labor", false).exempt).toBe(true);
    expect(calculateCourtFee(300_000, "alimony", false).fee).toBe(0);
  });

  test("потребитель: до 1 млн бесплатно, выше - шкала минус пошлина с 1 млн (п. 4 ст. 333.36)", () => {
    expect(calculateCourtFee(800_000, "consumer", false).fee).toBe(0);
    expect(calculateCourtFee(1_000_000, "disabled", false).fee).toBe(0);
    // 1 500 000: 25 000 + 1% × 500 000 = 30 000; минус 25 000 (пошлина с 1 000 000) = 5 000
    const r = calculateCourtFee(1_500_000, "consumer", false);
    expect(r.fullFee).toBeCloseTo(30_000, 2);
    expect(r.fee).toBeCloseTo(5_000, 2);
    expect(r.relief).toBeCloseTo(25_000, 2);
  });

  test("мировое соглашение в первой инстанции - вернут 70%", () => {
    expect(calculateCourtFee(200_000, "none", false).settlementRefund).toBeCloseTo(4_900, 2);
  });
});
