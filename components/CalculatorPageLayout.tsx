import type { ReactNode } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CalculatorSummary } from "@/components/CalculatorSummary";
import { Faq, type FaqItem } from "@/components/Faq";
import { RelatedCalculators } from "@/components/RelatedCalculators";
import { SourceNote } from "@/components/SourceNote";
import {
  getCategoryBySlug,
  getRelatedCalculators,
  type Calculator,
} from "@/lib/calculators/registry";
import { siteConfig } from "@/lib/site-config";
import {
  getMoscowYear,
  getRates,
  isRatesYearKnown,
  LAST_RATES_YEAR,
} from "@/lib/calculators/rates";
import { getCalculatorSummary } from "@/lib/calculators/summaries";
import { getContentModifiedAt } from "@/lib/content-dates";

type CalculatorPageLayoutProps = {
  calculator: Calculator;
  /** ISO-дата последнего обновления данных, например "2026-08-24" */
  updatedAt: string;
  sourceLabel: string;
  sourceUrl: string;
  /** Сам интерактивный калькулятор (форма + результат) */
  children: ReactNode;
  /** Пояснительный текст/методика расчёта, 300–600 слов */
  explanation: ReactNode;
  faq?: FaqItem[];
};

export function CalculatorPageLayout({
  calculator,
  updatedAt,
  sourceLabel,
  sourceUrl,
  children,
  explanation,
  faq = [],
}: CalculatorPageLayoutProps) {
  const category = getCategoryBySlug(calculator.category);
  const related = getRelatedCalculators(calculator.slug);
  const url = `${siteConfig.url}/${calculator.slug}`;
  const summary = getCalculatorSummary(calculator.slug, getRates());
  const modifiedAt = getContentModifiedAt(updatedAt);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: calculator.title,
        description: calculator.description,
        url,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "RUB",
        },
      },
      {
        "@type": "WebPage",
        name: calculator.title,
        description: calculator.description,
        url,
        inLanguage: "ru-RU",
        datePublished: calculator.publishedAt ?? siteConfig.publishedAt,
        dateModified: modifiedAt,
        ...(summary && { abstract: summary }),
        isPartOf: { "@id": `${siteConfig.url}/#website` },
        publisher: { "@id": `${siteConfig.url}/#organization` },
      },
    ],
  };

  return (
    <>
      <div className="print:hidden">
        <Breadcrumbs
          items={[
            ...(category
              ? [{ label: category.title, href: `/kalkulyatory/${category.slug}` }]
              : []),
            { label: calculator.shortTitle },
          ]}
        />
      </div>
      <article className="mx-auto max-w-6xl px-4 py-6">
        <h1 className="text-2xl font-bold sm:text-3xl">{calculator.title}</h1>
        <SourceNote updatedAt={modifiedAt} sourceLabel={sourceLabel} sourceUrl={sourceUrl} />
        {/* Краткий ответ: его цитируют поисковики и ИИ-ассистенты (см. lib/calculators/summaries.ts). */}
        {summary && <CalculatorSummary text={summary} />}
        {/* Страховка на случай, если 1 января наступило, а значения нового года не внесены в
            lib/calculators/rates.ts: калькуляторы продолжают считать по последнему известному году. */}
        {!isRatesYearKnown() && (
          <p className="mt-4 max-w-3xl rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-sm print:hidden">
            Значения МРОТ и предельных баз на {getMoscowYear()} год ещё не внесены - расчёт
            использует данные {LAST_RATES_YEAR} года и может отличаться от официального.
          </p>
        )}

        <div className="mt-6">{children}</div>

        <div className="print:hidden">
          <AdSlot />
        </div>

        <div className="mt-10 space-y-6 print:hidden">{explanation}</div>

        <div className="print:hidden">
          <Faq items={faq} />
          <RelatedCalculators calculators={related} />
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </article>
    </>
  );
}
