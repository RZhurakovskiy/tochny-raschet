import { describe, expect, test } from "vitest";
import { FIRST_RATES_YEAR, getRates, LAST_RATES_YEAR } from "@/lib/calculators/rates";
import { getPublishedCalculators } from "@/lib/calculators/registry";
import { getCalculatorSummary } from "@/lib/calculators/summaries";

const years = Array.from(
  { length: LAST_RATES_YEAR - FIRST_RATES_YEAR + 1 },
  (_, index) => FIRST_RATES_YEAR + index,
);

describe.each(years)("краткие ответы на %i год", (year) => {
  const rates = getRates(year);

  test.each(getPublishedCalculators().map((calculator) => calculator.slug))("%s", (slug) => {
    const summary = getCalculatorSummary(slug, rates);
    expect(summary, "у опубликованного калькулятора должен быть краткий ответ").toBeTruthy();
    expect(summary).not.toMatch(/undefined|NaN|Infinity|\$\{/);
  });

  test("годовые цифры подставляются из значений этого года", () => {
    expect(getCalculatorSummary("bolnichnyy", rates)).toContain(`в ${year} году`);
    expect(getCalculatorSummary("bolnichnyy", rates)).toContain(
      `за ${rates.sdzIncomeYears[0]} и ${rates.sdzIncomeYears[1]} годы`,
    );
  });
});

test("потолок пеней ЖКХ упоминается только пока он действует", () => {
  expect(getCalculatorSummary("peni", getRates(2026))).toContain("не выше 9,5%");
  expect(getCalculatorSummary("peni", getRates(2027))).toContain("без потолка");
});
