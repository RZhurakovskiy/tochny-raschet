"use client";

import {
  Calculator,
  type BreakdownStep,
  type CalculationResult,
  type CalculatorValues,
  type ResultLine,
} from "@/components/Calculator";
import { calculateSocialDeduction } from "@/lib/calculators/socialnyy-vychet";
import {
  CHILD_EDUCATION_DEDUCTION_LIMIT,
  SOCIAL_DEDUCTION_LIMIT,
} from "@/lib/calculators/constants";
import { formatCurrency } from "@/lib/format";

const LAW = "https://pravo.ppt.ru/kodeks/nk/st-219";

function calculate(values: CalculatorValues): CalculationResult {
  const monthlyIncome = Number(values.monthlyIncome);
  const input = {
    annualIncome: monthlyIncome * 12,
    treatment: Number(values.treatment) || 0,
    expensiveTreatment: Number(values.expensiveTreatment) || 0,
    ownEducation: Number(values.ownEducation) || 0,
    sport: Number(values.sport) || 0,
    otherInCommonLimit: Number(values.otherInCommonLimit) || 0,
    childEducation: Number(values.childEducation) || 0,
    childrenCount: Number(values.childrenCount) || 0,
  };

  if (monthlyIncome <= 0) return { ok: false, error: "Доход должен быть больше нуля" };
  if (input.childEducation > 0 && input.childrenCount <= 0) {
    return { ok: false, error: "Укажите, за скольких детей платили за обучение" };
  }

  const r = calculateSocialDeduction(input);
  if (r.totalDeduction <= 0) {
    return {
      ok: true,
      lines: [
        {
          label: "Вернёте",
          value: formatCurrency(0),
          hint: "Укажите хотя бы один вид расходов за год: лечение, обучение, спорт или страхование",
          emphasis: true,
        },
      ],
    };
  }

  const lines: ResultLine[] = [];
  if (r.commonSpent > 0) {
    lines.push({
      label: "Лечение, своё обучение, спорт",
      value: formatCurrency(r.commonDeduction),
      hint:
        r.commonSpent > r.commonDeduction
          ? `Потратили ${formatCurrency(r.commonSpent)}, но общий лимит - ${formatCurrency(SOCIAL_DEDUCTION_LIMIT)} в год`
          : undefined,
    });
  }
  if (input.childEducation > 0) {
    lines.push({
      label: "Обучение детей",
      value: formatCurrency(r.childDeduction),
      hint:
        input.childEducation > r.childDeduction
          ? `Лимит - ${formatCurrency(CHILD_EDUCATION_DEDUCTION_LIMIT)} на каждого ребёнка, на обоих родителей вместе`
          : undefined,
    });
  }
  if (r.expensiveDeduction > 0) {
    lines.push({
      label: "Дорогостоящее лечение",
      value: formatCurrency(r.expensiveDeduction),
      hint: "Без лимита, если в справке из клиники стоит код 2",
    });
  }
  lines.push({ label: "Вычет за год", value: formatCurrency(r.totalDeduction) });
  lines.push({ label: "Вернёте", value: formatCurrency(r.refund), emphasis: true });
  if (r.lostDeduction > 0) {
    lines.push({
      label: "Не хватит налога на",
      value: formatCurrency(r.lostDeduction),
      hint: `Вернуть можно не больше НДФЛ за год - ${formatCurrency(r.taxPaid)}. Остаток социального вычета на следующий год не переносится: часть расходов выгоднее заявить на супруга`,
    });
  }
  if (r.aboveLimits > 0) {
    lines.push({
      label: "Расходы сверх лимитов",
      value: formatCurrency(r.aboveLimits),
      hint: "В вычет не попадут. Лечение и обучение детей может заявить второй супруг со своим лимитом, если платёжные документы на него",
    });
  }

  const breakdown: BreakdownStep[] = [];
  if (r.commonSpent > 0) {
    breakdown.push({
      label: "Расходы в общем лимите",
      formula: `min(${formatCurrency(r.commonSpent)}, ${formatCurrency(SOCIAL_DEDUCTION_LIMIT)})`,
      result: formatCurrency(r.commonDeduction),
      lawLabel: "абз. 8 п. 2 ст. 219 НК РФ",
      lawHref: LAW,
    });
  }
  if (input.childEducation > 0) {
    breakdown.push({
      label: "Обучение детей",
      formula: `min(${formatCurrency(input.childEducation)}, ${formatCurrency(CHILD_EDUCATION_DEDUCTION_LIMIT)} × ${input.childrenCount})`,
      result: formatCurrency(r.childDeduction),
      lawLabel: "пп. 2 п. 1 ст. 219 НК РФ",
      lawHref: LAW,
    });
  }
  breakdown.push({
    label: "Возврат НДФЛ",
    formula: `НДФЛ от ${formatCurrency(input.annualIncome)} − НДФЛ от ${formatCurrency(input.annualIncome - r.usedDeduction)}`,
    result: formatCurrency(r.refund),
    note: "При доходе выше 2 400 000 ₽ в год часть вычета возвращается по 15% и выше",
  });

  return { ok: true, lines, breakdown };
}

const expense = (id: string, label: string, hint: string) => ({
  id,
  type: "number" as const,
  label,
  unit: "₽",
  min: 0,
  defaultValue: 0,
  hint,
});

export function SocialnyyVychetCalculatorForm() {
  return (
    <Calculator
      resultCardTitle="Социальный вычет"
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
          id: "monthlyIncome",
          type: "number",
          label: "Доход в месяц (до вычета НДФЛ)",
          unit: "₽",
          min: 0,
          placeholder: "Например, 100 000",
          hint: "В том году, за который заявляете вычет. Только доход, с которого удерживается НДФЛ",
        },
        expense(
          "treatment",
          "Лечение и лекарства",
          "Своё, супруга, родителей и детей до 18 лет (до 24 при очном обучении), включая стоматологию и ДМС",
        ),
        expense(
          "ownEducation",
          "Своё обучение",
          "А также супруга, братьев и сестёр до 24 лет - если они учатся очно. У вуза, курсов, автошколы должна быть лицензия",
        ),
        expense(
          "sport",
          "Фитнес и спорт",
          "Свой, детей до 18 лет (до 24 при очном обучении) и родителей-пенсионеров - если клуб есть в перечне Минспорта",
        ),
        expense(
          "otherInCommonLimit",
          "Страхование жизни, НПФ, оценка квалификации",
          "Договор страхования жизни на 5 лет и больше, взносы в негосударственный пенсионный фонд",
        ),
        expense(
          "childEducation",
          "Обучение детей",
          "Детсад, школа, кружки, вуз - у организации или ИП должна быть лицензия; дети до 24 лет при очной форме. Сумма за всех детей",
        ),
        {
          id: "childrenCount",
          type: "number",
          label: "За скольких детей платили",
          min: 0,
          max: 20,
          defaultValue: 1,
          hint: `Лимит ${formatCurrency(CHILD_EDUCATION_DEDUCTION_LIMIT)} - на каждого ребёнка`,
        },
        expense(
          "expensiveTreatment",
          "Дорогостоящее лечение",
          "Только если в справке об оплате медуслуг стоит код 2 - вычет без лимита",
        ),
      ]}
      calculate={calculate}
    />
  );
}
