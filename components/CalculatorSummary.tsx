"use client";

import { useState } from "react";

/**
 * Краткий ответ над формой. На телефоне свёрнут до двух строк, чтобы форма была на первом
 * экране; на широком экране виден целиком. Текст всегда целиком в HTML - его читают поисковики и
 * ИИ-ассистенты (см. lib/calculators/summaries.ts), сворачивание только визуальное.
 */
export function CalculatorSummary({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-4 max-w-3xl">
      <p className={`leading-relaxed ${expanded ? "" : "line-clamp-2 sm:line-clamp-none"}`}>
        {text}
      </p>
      {!expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-1 text-sm font-medium text-accent hover:underline sm:hidden print:hidden"
        >
          Подробнее
        </button>
      )}
    </div>
  );
}
