"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { APP_VERSION } from "@/lib/app-version";

const TOUR_KEY = `tochny-raschet-tour-${APP_VERSION}`;

/** Событие закрытия тура - его ждёт CookieNotice, чтобы не показываться поверх тура. */
export const TOUR_CLOSED_EVENT = "tochny-raschet:tour-closed";

/**
 * Тур показывается только на главной. Кто пришёл из поиска сразу на калькулятор, знает, зачем
 * пришёл: карточка в углу только закрывала бы ему форму и результат.
 */
const TOUR_PATH = "/";

/** Будет ли показан тур на этой странице (главная, и тур ещё не закрыт в этой версии сайта). */
export function isTourPending(): boolean {
  if (window.location.pathname !== TOUR_PATH) return false;
  try {
    return !window.localStorage.getItem(TOUR_KEY);
  } catch {
    return false;
  }
}

const POINTS = [
  {
    title: "Считает сразу",
    text: "Результат меняется по мере ввода, рядом формула и ссылка на закон.",
    icon: <path d="M4 12.5l4.5 4.5L20 6.5" strokeLinecap="round" strokeLinejoin="round" />,
  },
  {
    title: "Помнит ваши данные",
    text: "Зарплата и стаж подставляются в другие калькуляторы. Хранятся только в браузере.",
    icon: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: "Сохраняет расчёты",
    text: "Последние расчёты лежат в «Моих расчётах», результатом можно поделиться ссылкой.",
    icon: (
      <>
        <path d="M6 4.5h12v15l-6-4-6 4z" strokeLinejoin="round" />
      </>
    ),
  },
] as const;

function markSeen() {
  try {
    window.localStorage.setItem(TOUR_KEY, "seen");
  } catch {
    // Карточку всё равно можно закрыть, даже если сохранить выбор не удалось.
  }
}

/**
 * Короткое знакомство с сайтом при первом визите: карточка в углу экрана, которая не перекрывает
 * страницу и закрывается одним нажатием. Показывается один раз на версию (см. APP_VERSION).
 */
export function AppTour() {
  const [open, setOpen] = useState(false);

  // Небольшая пауза, чтобы карточка появилась после того, как страница отрисовалась.
  useEffect(() => {
    // Без localStorage isTourPending() даёт false: иначе карточка появлялась бы при каждом визите.
    const timer = window.setTimeout(() => {
      if (isTourPending()) setOpen(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function finish() {
    markSeen();
    setOpen(false);
    window.dispatchEvent(new Event(TOUR_CLOSED_EVENT));
  }

  if (!open) return null;

  return (
    <section
      aria-labelledby="app-tour-title"
      className="fixed inset-x-3 bottom-20 z-40 rounded-2xl border border-border bg-card p-5 shadow-xl shadow-black/20 motion-safe:animate-tour-in sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[23rem] print:hidden"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Первый раз здесь?</p>
          <h2 id="app-tour-title" className="mt-1 text-lg font-semibold tracking-tight">
            Коротко о том, как всё устроено
          </h2>
        </div>
        <button
          type="button"
          onClick={finish}
          aria-label="Закрыть"
          className="-mr-1.5 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-foreground"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <ul className="mt-4 space-y-3.5">
        {POINTS.map((point) => (
          <li key={point.title} className="flex gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
              <svg
                viewBox="0 0 24 24"
                className="h-[18px] w-[18px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                {point.icon}
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{point.title}</p>
              <p className="mt-0.5 text-sm leading-5 text-muted">{point.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Link
          href="/kak-schitaem"
          onClick={finish}
          className="text-sm text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Как мы считаем
        </Link>
        <button
          type="button"
          onClick={finish}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          Понятно
        </button>
      </div>
    </section>
  );
}
