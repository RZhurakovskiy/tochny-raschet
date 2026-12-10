"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TOUR_CLOSED_EVENT, isTourPending } from "@/components/AppTour";

const COOKIE_NOTICE_KEY = "tochny-raschet:cookie-notice";

/**
 * Уведомление о cookie Яндекс.Метрики (152-ФЗ). Показывается один раз; если открыт тур для
 * новичков, ждёт его закрытия, чтобы две карточки не наслаивались в углу экрана.
 */
export function CookieNotice({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let seen = true;
    try {
      seen = window.localStorage.getItem(COOKIE_NOTICE_KEY) !== null;
    } catch {
      // Без localStorage не показываем: иначе уведомление было бы на каждой странице.
    }
    if (seen) return;

    const show = () => setOpen(true);
    if (!isTourPending()) {
      const timer = window.setTimeout(show, 800);
      return () => window.clearTimeout(timer);
    }
    window.addEventListener(TOUR_CLOSED_EVENT, show, { once: true });
    return () => window.removeEventListener(TOUR_CLOSED_EVENT, show);
  }, [enabled]);

  function accept() {
    try {
      window.localStorage.setItem(COOKIE_NOTICE_KEY, "accepted");
    } catch {
      // Уведомление всё равно закроется.
    }
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      role="region"
      aria-label="Уведомление о cookie"
      className="fixed inset-x-3 bottom-20 z-40 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-lg shadow-black/10 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-md print:hidden"
    >
      <p className="min-w-0 flex-1 text-muted">
        Мы используем cookie Яндекс.Метрики, чтобы понимать, какие калькуляторы нужны. Введённые
        суммы не передаются.{" "}
        <Link href="/politika-konfidencialnosti" className="text-accent underline">
          Подробнее
        </Link>
      </p>
      <button
        type="button"
        onClick={accept}
        className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
      >
        Хорошо
      </button>
    </div>
  );
}
