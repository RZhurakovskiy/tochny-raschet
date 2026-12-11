/**
 * Госпошлина в суд общей юрисдикции и мировому судье (ст. 333.19 НК РФ, ставки для исков,
 * поданных с 08.09.2024, закон № 259-ФЗ). Арбитражный суд - другая шкала (ст. 333.21), её не
 * считаем.
 */

/** [нижняя граница цены иска, фиксированная часть, доля от суммы сверх границы]. */
const PROPERTY_CLAIM_SCALE: ReadonlyArray<readonly [number, number, number]> = [
  [100_000_000, 314_000, 0.0015],
  [50_000_000, 214_000, 0.002],
  [24_000_000, 136_000, 0.003],
  [8_000_000, 80_000, 0.0035],
  [3_000_000, 45_000, 0.007],
  [1_000_000, 25_000, 0.01],
  [500_000, 15_000, 0.02],
  [300_000, 10_000, 0.025],
  [100_000, 4_000, 0.03],
];
export const COURT_FEE_MIN = 4_000;
export const COURT_FEE_MAX = 900_000;
/** Неимущественный иск физлица (пп. 3 п. 1 ст. 333.19 НК РФ). */
export const COURT_FEE_NON_PROPERTY = 3_000;
/** Судебный приказ - половина пошлины по иску (пп. 2 п. 1 ст. 333.19 НК РФ). */
export const COURT_ORDER_SHARE = 0.5;
/**
 * Потребители и инвалиды I-II группы (пп. 4 и пп. 2 п. 3 ст. 333.36 НК РФ) при цене иска до
 * 1 000 000 ₽ пошлину не платят, а при большей - платят пошлину по шкале, уменьшенную на пошлину
 * при цене иска 1 000 000 ₽, то есть на 25 000 ₽ (п. 4 ст. 333.36 НК РФ). Не путать с «пошлиной с
 * суммы превышения»: так получилось бы больше.
 */
export const COURT_FEE_EXEMPT_CLAIM_PART = 1_000_000;
/** При мировом соглашении в первой инстанции возвращают 70% пошлины (пп. 3 п. 1 ст. 333.40 НК РФ). */
export const SETTLEMENT_REFUND_SHARE = 0.7;

/** Пошлина по имущественному иску по полной шкале, без льгот. */
export function propertyClaimFee(claim: number): number {
  if (claim <= 0) return 0;
  for (const [from, fixed, rate] of PROPERTY_CLAIM_SCALE) {
    if (claim > from) return Math.min(fixed + (claim - from) * rate, COURT_FEE_MAX);
  }
  return COURT_FEE_MIN;
}

/** Кто подаёт: от этого зависит освобождение (ст. 333.36 НК РФ). */
export type CourtFeeExemption =
  | "none"
  /** Работник по трудовому спору - освобождён полностью (ст. 393 ТК РФ, пп. 1 п. 1 ст. 333.36). */
  | "labor"
  /** Взыскание алиментов - освобождён полностью (пп. 2 п. 1 ст. 333.36). */
  | "alimony"
  /** Защита прав потребителей - до 1 000 000 ₽ без пошлины, выше - шкала минус 25 000 ₽. */
  | "consumer"
  /** Инвалид I или II группы - то же правило 1 000 000 ₽. */
  | "disabled";

export type CourtFeeResult = {
  /** Пошлина без льгот. */
  fullFee: number;
  /** На сколько льгота уменьшила пошлину. */
  relief: number;
  fee: number;
  exempt: boolean;
  /** Сколько вернут при мировом соглашении в первой инстанции. */
  settlementRefund: number;
};

export function calculateCourtFee(
  claim: number,
  exemption: CourtFeeExemption,
  courtOrder: boolean,
): CourtFeeResult {
  const share = courtOrder ? COURT_ORDER_SHARE : 1;
  const fullFee = propertyClaimFee(claim) * share;
  let fee = fullFee;
  if (exemption === "labor" || exemption === "alimony") fee = 0;
  if (exemption === "consumer" || exemption === "disabled") {
    fee =
      claim <= COURT_FEE_EXEMPT_CLAIM_PART
        ? 0
        : fullFee - propertyClaimFee(COURT_FEE_EXEMPT_CLAIM_PART) * share;
  }
  return {
    fullFee,
    relief: fullFee - fee,
    fee,
    exempt: fee === 0,
    settlementRefund: courtOrder ? 0 : fee * SETTLEMENT_REFUND_SHARE,
  };
}
