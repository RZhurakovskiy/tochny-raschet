/**
 * НДФЛ при продаже квартиры, дома или другого жилья физлицом - резидентом.
 *
 * - Минимальный срок владения - 5 лет; 3 года для жилья, полученного в наследство или в дар от
 *   члена семьи или близкого родственника, приватизированного, полученного по ренте, и для
 *   единственного жилья (п. 3, 4 ст. 217.1 НК РФ). Продали не раньше срока - налога нет.
 * - Доход - цена по договору, но не меньше 70% кадастровой стоимости на 1 января года продажи
 *   (п. 5 ст. 214.10 НК РФ).
 * - Доход уменьшают либо на 1 000 000 ₽ имущественного вычета, либо на подтверждённые расходы на
 *   покупку (пп. 1, 2 п. 2 ст. 220 НК РФ) - берём то, что выгоднее.
 * - С 2025 года доходы от продажи имущества облагаются отдельно от зарплаты: 13% до 2 400 000 ₽
 *   налоговой базы за год и 15% сверх (п. 1.1 ст. 224 НК РФ).
 */

export const SALE_DEDUCTION = 1_000_000;
export const CADASTRAL_SHARE = 0.7;
export const MIN_OWNERSHIP_YEARS = 5;
export const MIN_OWNERSHIP_YEARS_SPECIAL = 3;
const SALE_RATE_THRESHOLD = 2_400_000;
const SALE_RATE_LOW = 0.13;
const SALE_RATE_HIGH = 0.15;

/** "2023-02-28" + 3 года → "2026-02-28"; 29 февраля в невисокосный год - 28 февраля. */
export function addYearsIso(isoDate: string, years: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const year = y + years;
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export type SaleTaxInput = {
  salePrice: number;
  /** Кадастровая стоимость на 1 января года продажи; 0 - не знаем или не определена. */
  cadastralValue: number;
  /** Подтверждённые документами расходы на покупку этого жилья; 0 - документов нет. */
  purchaseCost: number;
  /** Дата начала владения (ГГГГ-ММ-ДД): регистрация права, для наследства - день смерти наследодателя. */
  ownedSince: string;
  saleDate: string;
  /** Есть основание для срока 3 года: наследство, дар от родственника, приватизация, рента, единственное жильё. */
  shortTerm: boolean;
};

export type SaleTaxResult =
  | {
      exempt: true;
      minYears: number;
      /** С какой даты продажа уже без налога. */
      freeFrom: string;
    }
  | {
      exempt: false;
      minYears: number;
      freeFrom: string;
      /** Доход для налога: цена или 70% кадастровой - что больше. */
      income: number;
      cadastralApplied: boolean;
      deduction: number;
      deductionKind: "standard" | "expenses";
      base: number;
      tax: number;
    };

export function calculateSaleTax(input: SaleTaxInput): SaleTaxResult {
  const minYears = input.shortTerm ? MIN_OWNERSHIP_YEARS_SPECIAL : MIN_OWNERSHIP_YEARS;
  const freeFrom = addYearsIso(input.ownedSince, minYears);
  if (input.saleDate >= freeFrom) return { exempt: true, minYears, freeFrom };

  const cadastralFloor = input.cadastralValue * CADASTRAL_SHARE;
  const cadastralApplied = cadastralFloor > input.salePrice;
  const income = cadastralApplied ? cadastralFloor : input.salePrice;
  const deductionKind = input.purchaseCost > SALE_DEDUCTION ? "expenses" : "standard";
  const deduction = Math.max(input.purchaseCost, SALE_DEDUCTION);
  const base = Math.max(income - deduction, 0);
  const tax =
    Math.min(base, SALE_RATE_THRESHOLD) * SALE_RATE_LOW +
    Math.max(base - SALE_RATE_THRESHOLD, 0) * SALE_RATE_HIGH;

  return {
    exempt: false,
    minYears,
    freeFrom,
    income,
    cadastralApplied,
    deduction,
    deductionKind,
    base,
    tax,
  };
}
