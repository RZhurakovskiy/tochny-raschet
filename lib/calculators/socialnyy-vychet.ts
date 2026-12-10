import {
  CHILD_EDUCATION_DEDUCTION_LIMIT,
  SOCIAL_DEDUCTION_LIMIT,
} from "@/lib/calculators/constants";
import { calculateAnnualNdfl } from "@/lib/calculators/ndfl";

export type SocialDeductionInput = {
  /** Годовой доход, облагаемый НДФЛ. */
  annualIncome: number;
  /** Лечение и лекарства (себе, супругу, родителям, детям), ДМС - в общий лимит. */
  treatment: number;
  /** Дорогостоящее лечение по перечню Правительства - без лимита. */
  expensiveTreatment: number;
  /** Своё обучение, супруга, братьев и сестёр - в общий лимит. */
  ownEducation: number;
  /** Фитнес и спорт - в общий лимит. */
  sport: number;
  /** Страхование жизни от 5 лет, НПФ, оценка квалификации - в общий лимит. */
  otherInCommonLimit: number;
  /** Обучение детей - сумма по всем детям. */
  childEducation: number;
  /** На скольких детей потрачено на обучение. */
  childrenCount: number;
};

export type SocialDeductionResult = {
  /** Расходы, которые идут в общий лимит, до ограничения. */
  commonSpent: number;
  /** Часть общих расходов, принятая к вычету (не больше 150 000 ₽). */
  commonDeduction: number;
  childLimit: number;
  childDeduction: number;
  expensiveDeduction: number;
  /** Сколько расходов сверх лимитов в вычет не попадёт. */
  aboveLimits: number;
  /** Все вычеты вместе до сравнения с доходом. */
  totalDeduction: number;
  /** Сколько вычета реально уменьшит доход: не больше самого дохода. */
  usedDeduction: number;
  /** Вычет сверх дохода года - сгорает, на следующий год социальный вычет не переносится. */
  lostDeduction: number;
  refund: number;
  /** Весь НДФЛ за год - больше него не вернут. */
  taxPaid: number;
};

/**
 * Возврат НДФЛ по социальному вычету за один год. Вычет уменьшает доход, а возврат - это разница
 * налога по прогрессивной шкале до и после вычета: при доходе выше 2 400 000 ₽ часть вернётся
 * по 15% и выше, а не по 13%.
 */
export function calculateSocialDeduction(input: SocialDeductionInput): SocialDeductionResult {
  const commonSpent = input.treatment + input.ownEducation + input.sport + input.otherInCommonLimit;
  const commonDeduction = Math.min(commonSpent, SOCIAL_DEDUCTION_LIMIT);
  const childLimit = CHILD_EDUCATION_DEDUCTION_LIMIT * Math.max(input.childrenCount, 0);
  const childDeduction = Math.min(input.childEducation, childLimit);
  const expensiveDeduction = input.expensiveTreatment;
  const aboveLimits = commonSpent - commonDeduction + (input.childEducation - childDeduction);

  const totalDeduction = commonDeduction + childDeduction + expensiveDeduction;
  const income = Math.max(input.annualIncome, 0);
  const usedDeduction = Math.min(totalDeduction, income);
  const taxPaid = calculateAnnualNdfl(income).totalTax;
  const refund = taxPaid - calculateAnnualNdfl(income - usedDeduction).totalTax;

  return {
    commonSpent,
    commonDeduction,
    childLimit,
    childDeduction,
    expensiveDeduction,
    aboveLimits,
    totalDeduction,
    usedDeduction,
    lostDeduction: totalDeduction - usedDeduction,
    refund,
    taxPaid,
  };
}
