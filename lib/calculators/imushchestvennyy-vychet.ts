import {
  MORTGAGE_INTEREST_DEDUCTION_LIMIT,
  PROPERTY_DEDUCTION_LIMIT,
} from "@/lib/calculators/constants";
import { calculateAnnualNdfl } from "@/lib/calculators/ndfl";

/** Защита от бесконечного цикла при очень маленьком доходе: вычет переносится без срока. */
const MAX_YEARS = 60;

export type PropertyDeductionInput = {
  /** Стоимость жилья по договору (вместе с отделкой, если она в договоре или куплена отдельно). */
  propertyCost: number;
  /** Маткапитал, субсидии и прочие бюджетные деньги - из базы вычета исключаются. */
  publicFunds: number;
  /** Часть лимита 2 000 000 ₽, уже использованная по другому жилью. */
  previouslyUsed: number;
  /** Проценты по ипотеке на это жильё - уплаченные и будущие. */
  mortgageInterest: number;
  /** Годовой доход, облагаемый НДФЛ (до удержания налога). */
  annualIncome: number;
};

export type PropertyDeductionYear = {
  year: number;
  propertyClaimed: number;
  interestClaimed: number;
  propertyRefund: number;
  interestRefund: number;
};

export type PropertyDeductionResult = {
  /** Стоимость за вычетом бюджетных денег. */
  ownCost: number;
  /** Сколько лимита 2 000 000 ₽ ещё доступно человеку. */
  availableLimit: number;
  /** База основного вычета по этому жилью. */
  propertyBase: number;
  /** Остаток лимита, который можно перенести на другое жильё. */
  limitLeftForFuture: number;
  /** Часть стоимости сверх лимита - этому человеку вычетом не покрывается. */
  costAboveLimit: number;
  interestBase: number;
  interestAboveLimit: number;
  propertyRefund: number;
  interestRefund: number;
  totalRefund: number;
  years: PropertyDeductionYear[];
};

/**
 * Считает возврат НДФЛ по основному вычету и вычету по ипотечным процентам. Каждый год вычет
 * заявляется на весь доход года: сначала основной, потом проценты (так обычно и подают
 * декларацию). Возврат за год - разница налога по прогрессивной шкале до и после вычета, поэтому
 * при доходе выше 2 400 000 ₽ он больше 13%.
 */
export function calculatePropertyDeduction(input: PropertyDeductionInput): PropertyDeductionResult {
  const ownCost = Math.max(input.propertyCost - input.publicFunds, 0);
  const availableLimit = Math.max(PROPERTY_DEDUCTION_LIMIT - input.previouslyUsed, 0);
  const propertyBase = Math.min(ownCost, availableLimit);
  const interestBase = Math.min(
    Math.max(input.mortgageInterest, 0),
    MORTGAGE_INTEREST_DEDUCTION_LIMIT,
  );

  const years: PropertyDeductionYear[] = [];
  const income = input.annualIncome;
  if (income > 0) {
    const fullTax = calculateAnnualNdfl(income).totalTax;
    let propertyLeft = propertyBase;
    let interestLeft = interestBase;
    while ((propertyLeft > 0.005 || interestLeft > 0.005) && years.length < MAX_YEARS) {
      const propertyClaimed = Math.min(propertyLeft, income);
      const interestClaimed = Math.min(interestLeft, income - propertyClaimed);
      const taxAfterProperty = calculateAnnualNdfl(income - propertyClaimed).totalTax;
      const taxAfterAll = calculateAnnualNdfl(income - propertyClaimed - interestClaimed).totalTax;
      years.push({
        year: years.length + 1,
        propertyClaimed,
        interestClaimed,
        propertyRefund: fullTax - taxAfterProperty,
        interestRefund: taxAfterProperty - taxAfterAll,
      });
      propertyLeft -= propertyClaimed;
      interestLeft -= interestClaimed;
    }
  }

  const propertyRefund = years.reduce((sum, y) => sum + y.propertyRefund, 0);
  const interestRefund = years.reduce((sum, y) => sum + y.interestRefund, 0);

  return {
    ownCost,
    availableLimit,
    propertyBase,
    limitLeftForFuture: availableLimit - propertyBase,
    costAboveLimit: ownCost - propertyBase,
    interestBase,
    interestAboveLimit: Math.max(input.mortgageInterest - MORTGAGE_INTEREST_DEDUCTION_LIMIT, 0),
    propertyRefund,
    interestRefund,
    totalRefund: propertyRefund + interestRefund,
    years,
  };
}
