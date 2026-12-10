import { describe, expect, test } from "vitest";
import { checkPayment } from "@/lib/calculators/audit";

describe("сверка выплаты с расчётом", () => {
  test("разница в пределах округления НДФЛ - совпадает", () => {
    expect(checkPayment(28_550.17, 28_550)).toEqual({ status: "match", diff: 0.17 });
    expect(checkPayment(28_550, 28_560).status).toBe("match");
  });

  test("до 1% суммы - почти совпадает", () => {
    // 1% от 28 550 = 285,5
    expect(checkPayment(28_550, 28_300)).toEqual({ status: "close", diff: 250 });
  });

  test("с допуском 10% (упрощённый расчёт) разница 8% - почти совпадает", () => {
    expect(checkPayment(100_000, 92_000, 0.1)).toEqual({ status: "close", diff: 8_000 });
    expect(checkPayment(100_000, 85_000, 0.1).status).toBe("underpaid");
  });

  test("больше 1% меньше расчёта - недоплата", () => {
    expect(checkPayment(28_550, 25_000)).toEqual({ status: "underpaid", diff: 3_550 });
  });

  test("больше 1% сверх расчёта - переплата", () => {
    expect(checkPayment(28_550, 32_000)).toEqual({ status: "overpaid", diff: -3_450 });
  });
});
