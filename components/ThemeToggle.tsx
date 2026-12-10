"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * Выбор темы: светлая, тёмная или как в системе. Выбор хранится в localStorage под ключом
 * "theme"; без сохранённого выбора действует тёмная тема (см. THEME_INIT_SCRIPT в app/layout.tsx,
 * который применяет тему до первой отрисовки по тем же правилам).
 */
type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "theme";
const DEFAULT_PREFERENCE: ThemePreference = "dark";
const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

type Listener = () => void;
const listeners = new Set<Listener>();

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    // localStorage недоступен - действует тема по умолчанию
  }
  return DEFAULT_PREFERENCE;
}

function getServerSnapshot(): ThemePreference {
  return DEFAULT_PREFERENCE;
}

function applyTheme(preference: ThemePreference) {
  const isDark =
    preference === "system" ? window.matchMedia(SYSTEM_DARK_QUERY).matches : preference === "dark";
  document.documentElement.classList.toggle("dark", isDark);
}

function setPreference(next: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // localStorage может быть недоступен (приватный режим и т.п.) - выбор просто не сохранится
  }
  applyTheme(next);
  listeners.forEach((listener) => listener());
}

const SUN = (
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </>
);
const MOON = <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />;
const MONITOR = (
  <>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </>
);

const OPTIONS: { value: ThemePreference; label: string; icon: ReactNode }[] = [
  { value: "light", label: "Светлая", icon: SUN },
  { value: "dark", label: "Тёмная", icon: MOON },
  { value: "system", label: "Как в системе", icon: MONITOR },
];

function Icon({ children, className = "h-5 w-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function ThemeToggle() {
  const preference = useSyncExternalStore(subscribe, readPreference, getServerSnapshot);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // В режиме "как в системе" следим за сменой системной темы, пока вкладка открыта.
  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia(SYSTEM_DARK_QUERY);
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current = OPTIONS.find((option) => option.value === preference) ?? OPTIONS[1];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Тема: ${current.label.toLowerCase()}`}
        className="rounded-md p-2 text-muted hover:bg-accent-soft hover:text-accent-soft-foreground"
      >
        <Icon>{current.icon}</Icon>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Тема оформления"
          className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl shadow-black/20"
        >
          {OPTIONS.map((option) => {
            const selected = option.value === preference;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  setPreference(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent-soft hover:text-accent-soft-foreground ${
                  selected ? "text-foreground" : "text-muted"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0">{option.icon}</Icon>
                <span className="flex-1">{option.label}</span>
                {selected && (
                  <Icon className="h-4 w-4 shrink-0 text-accent">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </Icon>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
