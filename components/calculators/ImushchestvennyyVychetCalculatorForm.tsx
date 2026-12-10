"use client";

import {
  Calculator,
  type BreakdownStep,
  type CalculationResult,
  type CalculatorValues,
  type ResultLine,
} from "@/components/Calculator";
import {
  calculatePropertyDeduction,
  type PropertyDeductionResult,
} from "@/lib/calculators/imushchestvennyy-vychet";
import {
  MORTGAGE_INTEREST_DEDUCTION_LIMIT,
  PROPERTY_DEDUCTION_LIMIT,
} from "@/lib/calculators/constants";
import { formatCurrency } from "@/lib/format";

/** Сколько лет расписывать в пошаговом разборе - дальше годы одинаковые. */
const BREAKDOWN_YEARS = 5;

function yearsLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} год`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} года`;
  return `${count} лет`;
}

function buildBreakdown(
  propertyCost: number,
  publicFunds: number,
  previouslyUsed: number,
  mortgageInterest: number,
  annualIncome: number,
  result: PropertyDeductionResult,
): BreakdownStep[] {
  const steps: BreakdownStep[] = [
    {
      label: "База основного вычета",
      formula: `min(${formatCurrency(propertyCost)}${publicFunds > 0 ? ` − ${formatCurrency(publicFunds)}` : ""}, ${formatCurrency(PROPERTY_DEDUCTION_LIMIT)}${previouslyUsed > 0 ? ` − ${formatCurrency(previouslyUsed)}` : ""})`,
      result: formatCurrency(result.propertyBase),
      note:
        publicFunds > 0
          ? "Маткапитал и бюджетные субсидии из стоимости исключаются (п. 5 ст. 220 НК РФ)"
          : undefined,
      lawLabel: "пп. 1 п. 3 ст. 220 НК РФ",
      lawHref: "https://pravo.ppt.ru/kodeks/nk/st-220",
    },
  ];
  if (mortgageInterest > 0) {
    steps.push({
      label: "База вычета по процентам",
      formula: `min(${formatCurrency(mortgageInterest)}, ${formatCurrency(MORTGAGE_INTEREST_DEDUCTION_LIMIT)})`,
      result: formatCurrency(result.interestBase),
      lawLabel: "п. 4 ст. 220 НК РФ",
      lawHref: "https://pravo.ppt.ru/kodeks/nk/st-220",
    });
  }
  for (const year of result.years.slice(0, BREAKDOWN_YEARS)) {
    const claimed = year.propertyClaimed + year.interestClaimed;
    steps.push({
      label: `${year.year}-й год: вычет ${formatCurrency(claimed)}`,
      formula: `НДФЛ от ${formatCurrency(annualIncome)} − НДФЛ от ${formatCurrency(annualIncome - claimed)}`,
      result: formatCurrency(year.propertyRefund + year.interestRefund),
      note:
        year.interestClaimed > 0 && year.propertyClaimed > 0
          ? `Из них основной вычет ${formatCurrency(year.propertyClaimed)}, проценты ${formatCurrency(year.interestClaimed)}`
          : year.interestClaimed > 0
            ? "Вычет по процентам"
            : undefined,
    });
  }
  if (result.years.length > BREAKDOWN_YEARS) {
    steps.push({
      label: `Ещё ${yearsLabel(result.years.length - BREAKDOWN_YEARS)} по той же схеме`,
      result: formatCurrency(
        result.years
          .slice(BREAKDOWN_YEARS)
          .reduce((sum, y) => sum + y.propertyRefund + y.interestRefund, 0),
      ),
    });
  }
  return steps;
}

/** Ответ «вернуть нечего» с объяснением почему. */
function noRefund(reason: string): CalculationResult {
  return {
    ok: true,
    lines: [{ label: "Вернёте", value: formatCurrency(0), hint: reason, emphasis: true }],
  };
}

function calculate(values: CalculatorValues): CalculationResult {
  const propertyCost = Number(values.propertyCost);
  const monthlyIncome = Number(values.monthlyIncome);
  const publicFunds = Number(values.publicFunds) || 0;
  const previouslyUsed = Number(values.previouslyUsed) || 0;
  const mortgageInterest = Number(values.mortgageInterest) || 0;
  const married = Boolean(values.married);

  if (propertyCost <= 0) return { ok: false, error: "Стоимость жилья должна быть больше нуля" };
  if (monthlyIncome <= 0) return { ok: false, error: "Доход должен быть больше нуля" };
  // Это не ошибки ввода, а ответ «вычета нет» - показываем как обычный результат, не красным.
  if (publicFunds >= propertyCost) {
    return noRefund(
      "Жильё оплачено маткапиталом и субсидиями целиком - бюджетные деньги в вычет не входят (п. 5 ст. 220 НК РФ)",
    );
  }
  if (previouslyUsed >= PROPERTY_DEDUCTION_LIMIT && mortgageInterest <= 0) {
    return noRefund(
      `Лимит основного вычета ${formatCurrency(PROPERTY_DEDUCTION_LIMIT)} уже использован. Остаётся только вычет по процентам, если жильё куплено в ипотеку - укажите их выше`,
    );
  }

  const annualIncome = monthlyIncome * 12;
  const result = calculatePropertyDeduction({
    propertyCost,
    publicFunds,
    previouslyUsed,
    mortgageInterest,
    annualIncome,
  });

  const lines: ResultLine[] = [
    { label: "Основной вычет", value: formatCurrency(result.propertyBase) },
    { label: "Вернёте за покупку", value: formatCurrency(result.propertyRefund) },
  ];
  if (result.limitLeftForFuture > 0) {
    lines.push({
      label: "Остаток лимита на другое жильё",
      value: formatCurrency(result.limitLeftForFuture),
      hint: "Неиспользованный остаток основного вычета переносится на следующую покупку",
    });
  }
  if (mortgageInterest > 0) {
    lines.push(
      { label: "Вычет по процентам", value: formatCurrency(result.interestBase) },
      { label: "Вернёте с процентов", value: formatCurrency(result.interestRefund) },
    );
    if (result.interestAboveLimit > 0) {
      lines.push({
        label: "Проценты сверх лимита",
        value: formatCurrency(result.interestAboveLimit),
        hint: `Вычет по процентам - не больше ${formatCurrency(MORTGAGE_INTEREST_DEDUCTION_LIMIT)} на человека`,
      });
    }
  }
  lines.push(
    { label: "Итого вернёте", value: formatCurrency(result.totalRefund), emphasis: true },
    {
      label: "За сколько лет",
      value: yearsLabel(result.years.length),
      hint: "При неизменном доходе: каждый год возвращается не больше НДФЛ, удержанного за этот год",
    },
  );
  if (married && result.costAboveLimit > 0) {
    const spouseBase = Math.min(result.costAboveLimit, PROPERTY_DEDUCTION_LIMIT);
    lines.push({
      label: "Супруг может заявить ещё",
      value: formatCurrency(spouseBase),
      hint: `Жильё, купленное в браке, - общее: у каждого супруга свой лимит ${formatCurrency(PROPERTY_DEDUCTION_LIMIT)}, если супруг его ещё не использовал. При ставке 13% это до ${formatCurrency(spouseBase * 0.13)} возврата`,
    });
  }

  return {
    ok: true,
    lines,
    breakdown: buildBreakdown(
      propertyCost,
      publicFunds,
      previouslyUsed,
      mortgageInterest,
      annualIncome,
      result,
    ),
  };
}

export function ImushchestvennyyVychetCalculatorForm() {
  return (
    <Calculator
      resultCardTitle="Вычет за жильё"
      profileSync={[
        {
          fieldId: "monthlyIncome",
          profileKey: "monthlyIncome",
          toProfile: (v) => Number(v),
          fromProfile: (v) => v,
        },
      ]}
      fields={[
        {
          id: "propertyCost",
          type: "number",
          label: "Стоимость жилья",
          unit: "₽",
          min: 0,
          placeholder: "Например, 6 000 000",
          hint: "По договору купли-продажи или ДДУ; отделку можно добавить, если жильё куплено без неё",
        },
        {
          id: "monthlyIncome",
          type: "number",
          label: "Доход в месяц (до вычета НДФЛ)",
          unit: "₽",
          min: 0,
          placeholder: "Например, 100 000",
          hint: "Только доход, с которого удерживается НДФЛ: зарплата, аренда, продажа имущества",
        },
        {
          id: "mortgageInterest",
          type: "number",
          label: "Проценты по ипотеке",
          unit: "₽",
          min: 0,
          defaultValue: 0,
          hint: "Уплаченные и будущие, из графика платежей. Если ипотеки нет - оставьте 0",
        },
        {
          id: "publicFunds",
          type: "number",
          label: "Маткапитал и субсидии",
          unit: "₽",
          min: 0,
          defaultValue: 0,
          hint: "Бюджетные деньги в вычет не входят; ипотека с господдержкой - входит",
        },
        {
          id: "previouslyUsed",
          type: "number",
          label: "Уже получали вычет на сумму",
          unit: "₽",
          min: 0,
          max: PROPERTY_DEDUCTION_LIMIT,
          defaultValue: 0,
          hint: "Если уже заявляли основной вычет по другому жилью - сколько из 2 000 000 ₽",
        },
        {
          id: "married",
          type: "checkbox",
          label: "Жильё куплено в браке - супруг тоже может заявить вычет",
        },
      ]}
      calculate={calculate}
    />
  );
}
