import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

/**
 * Заголовки безопасности для всех страниц. Строгий CSP пока не включаем: Метрика и РСЯ
 * подгружают скрипты с нескольких доменов Яндекса, и неточный список молча сломал бы статистику
 * или рекламу. Остальное - без риска для работы сайта.
 */
const SECURITY_HEADERS = [
  // Браузер не угадывает тип файла по содержимому - закрывает подмену скрипта под видом картинки.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // На чужие сайты (ссылки на законы и т. п.) уходит только домен, без пути и ?суммы=... из адреса.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Сайт нельзя встроить в чужой iframe - защита от кликджекинга.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

export default function nextConfig(phase: string): NextConfig {
  // NEXT_PUBLIC_SITE_URL вшивается в страницы при сборке: canonical, sitemap, robots, llms.txt,
  // OG и разметка. Без него в lib/site-config.ts подставился бы http://localhost:3000, и
  // поисковики проиндексировали бы ссылки на localhost. Поэтому сборка без адреса - ошибка.
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.NEXT_PUBLIC_SITE_URL) {
    throw new Error(
      "Не задан NEXT_PUBLIC_SITE_URL - адрес сайта без слэша на конце, например " +
        "https://tochniy-raschet.ru. Укажите его в .env.local или в окружении сборки. " +
        "Для локальной проверки сборки подойдёт http://localhost:3000.",
    );
  }
  return {
    // Не сообщаем всем, что сайт на Next.js.
    poweredByHeader: false,
    async headers() {
      return [{ source: "/:path*", headers: SECURITY_HEADERS }];
    },
  };
}
