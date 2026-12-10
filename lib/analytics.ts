import { siteConfig } from "@/lib/site-config";

declare global {
  interface Window {
    ym?: (counterId: number, action: string, ...rest: unknown[]) => void;
  }
}

/**
 * Адрес страницы для Метрики - без query-строки и якоря. Калькуляторы хранят введённые значения
 * в адресе (?monthlyIncome=150000), и без этой очистки доходы и долги посетителей попадали бы в
 * отчёты Яндекса. Для статистики достаточно пути страницы.
 */
export function analyticsUrl(href: string): string {
  const url = new URL(href, window.location.origin);
  return url.origin + url.pathname;
}

/** Отправляет цель в Яндекс.Метрику, если счётчик подключён. Безопасно вызывать всегда. */
export function reachGoal(goalName: string): void {
  if (typeof window === "undefined" || typeof window.ym !== "function") return;

  const counterId = Number(siteConfig.yandexMetrikaId);
  if (!counterId) return;

  window.ym(counterId, "reachGoal", goalName);
}
