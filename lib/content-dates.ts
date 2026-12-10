import { getRatesYear } from "@/lib/calculators/rates";

/**
 * Дата последнего изменения содержимого страницы для «Данные обновлены» и dateModified в
 * разметке. 1 января страницы переходят на значения нового года (lib/calculators/rates.ts),
 * поэтому дата не может быть раньше начала текущего расчётного года - иначе поисковики и
 * ИИ-ассистенты сочтут страницу с актуальными цифрами устаревшей.
 */
export function getContentModifiedAt(updatedAt: string): string {
  const ratesYearStart = `${getRatesYear()}-01-01`;
  return updatedAt < ratesYearStart ? ratesYearStart : updatedAt;
}
