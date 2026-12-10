/**
 * Переходы между страницами внутри сайта идут без перезагрузки, поэтому Яндекс.Метрика сама их
 * не видит - сообщаем ей о каждом переходе вручную (первый просмотр учитывает сам init счётчика).
 * replace-навигацию не считаем: это смена параметров на той же странице, а не новый просмотр.
 */
export function onRouterTransitionStart(
  url: string,
  navigationType: "push" | "replace" | "traverse",
) {
  if (navigationType === "replace") return;

  const counterId = Number(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID);
  if (!counterId || typeof window.ym !== "function") return;

  window.ym(counterId, "hit", new URL(url, window.location.origin).href, {
    referer: window.location.href,
  });
}
