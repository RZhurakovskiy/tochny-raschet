import { describe, expect, test } from "vitest";
import { countOverdueDays, todayInMoscow } from "@/lib/calculators/peni";

describe("дни просрочки по датам", () => {
  test("срок 10-го, оплата 12-го - 2 дня: день срока не считается, день оплаты считается", () => {
    expect(countOverdueDays("2026-03-10", "2026-03-12")).toBe(2);
  });

  test("оплата в последний день срока - просрочки нет", () => {
    expect(countOverdueDays("2026-03-10", "2026-03-10")).toBe(0);
  });

  test("переход через месяц и високосный февраль 2028 года", () => {
    // 28.02 -> 29.02 -> 01.03: 2 дня
    expect(countOverdueDays("2028-02-28", "2028-03-01")).toBe(2);
    // январь (31) + февраль 2027 (28) = 59 дней с 31.12.2026 по 28.02.2027
    expect(countOverdueDays("2026-12-31", "2027-02-28")).toBe(59);
  });

  test("переход на летнее время не влияет: даты считаются в UTC", () => {
    expect(countOverdueDays("2026-03-01", "2026-04-01")).toBe(31);
    expect(countOverdueDays("2026-10-01", "2026-11-01")).toBe(31);
  });

  test("сегодня по Москве: 21:30 UTC 31 декабря - уже 1 января", () => {
    expect(todayInMoscow(new Date("2026-12-31T21:30:00Z"))).toBe("2027-01-01");
    expect(todayInMoscow(new Date("2026-12-31T20:59:00Z"))).toBe("2026-12-31");
  });
});
