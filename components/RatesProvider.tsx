"use client";

import { createContext, useContext, type ReactNode } from "react";
import { getRates, LAST_RATES_YEAR, type YearRates } from "@/lib/calculators/rates";

const RatesYearContext = createContext<number>(LAST_RATES_YEAR);

/**
 * Передаёт в калькуляторы год, выбранный сервером при отрисовке страницы (см. lib/calculators/rates.ts).
 * Браузер не определяет год сам: иначе текст страницы и расчёт могли бы разойтись в новогоднюю ночь,
 * пока страница ещё не перегенерирована.
 */
export function RatesProvider({ year, children }: { year: number; children: ReactNode }) {
  return <RatesYearContext.Provider value={year}>{children}</RatesYearContext.Provider>;
}

/** Значения МРОТ, предельных баз и т.п. на год, по которому сейчас считает сайт. */
export function useRates(): YearRates {
  return getRates(useContext(RatesYearContext));
}
