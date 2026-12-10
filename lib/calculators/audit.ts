/**
 * Сверка выплаты: сколько человеку заплатили на самом деле против того, сколько положено по
 * расчёту. Небольшая разница - норма: НДФЛ округляется до рубля, средний заработок - до копеек,
 * а бухгалтерия могла учесть день-два иначе. Поэтому «почти совпадает» - отдельный исход, а не
 * «недоплатили».
 */
export type PaymentCheck =
  | { status: "match"; diff: number }
  | { status: "close"; diff: number }
  | { status: "underpaid"; diff: number }
  | { status: "overpaid"; diff: number };

/** До этой разницы - округления, не о чем говорить. */
export const AUDIT_ROUNDING_TOLERANCE = 10;
/** До этой доли от суммы - «почти совпадает»: сдвиг на день или иное округление среднего. */
export const AUDIT_CLOSE_SHARE = 0.01;

/**
 * diff > 0 - недоплатили, diff < 0 - заплатили больше расчёта. closeShare - допуск «почти
 * совпадает»: шире там, где наш расчёт упрощённый (выходное пособие считаем от дохода / 12, а
 * бухгалтерия - по рабочим дням месяца).
 */
export function checkPayment(
  expected: number,
  paid: number,
  closeShare: number = AUDIT_CLOSE_SHARE,
): PaymentCheck {
  const diff = Math.round((expected - paid) * 100) / 100;
  const abs = Math.abs(diff);
  if (abs <= AUDIT_ROUNDING_TOLERANCE) return { status: "match", diff };
  if (abs <= expected * closeShare) return { status: "close", diff };
  return { status: diff > 0 ? "underpaid" : "overpaid", diff };
}
