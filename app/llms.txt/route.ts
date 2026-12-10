import { getPublishedArticles } from "@/lib/articles/registry";
import { RATES_UPDATED_AT } from "@/lib/calculators/constants";
import { getRates } from "@/lib/calculators/rates";
import { CATEGORIES, getCalculatorsByCategory } from "@/lib/calculators/registry";
import { getCalculatorSummary } from "@/lib/calculators/summaries";
import { getContentModifiedAt } from "@/lib/content-dates";
import { siteConfig } from "@/lib/site-config";

/**
 * /llms.txt (llmstxt.org) - карта сайта для языковых моделей: какие есть калькуляторы, что и по
 * какому закону каждый считает, с актуальными для текущего года цифрами. Собирается из реестра и
 * тех же кратких ответов, что выводятся на страницах, поэтому не расходится с сайтом.
 */
export const dynamic = "force-static";
// Цифры зависят от расчётного года - пересобираем вместе со страницами.
export const revalidate = 3600;

export function GET() {
  const rates = getRates();
  const lines: string[] = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description} Расчёты выполняются в браузере, по формулам из законов РФ, со ссылками на первоисточники.`,
    "",
    `Значения на ${rates.year} год (МРОТ ${rates.mrot.toLocaleString("ru-RU")} ₽ и предельные базы страховых взносов) обновлены ${getContentModifiedAt(RATES_UPDATED_AT)}. Методика: ${siteConfig.url}/kak-schitaem`,
  ];

  for (const category of CATEGORIES) {
    const calculators = getCalculatorsByCategory(category.slug).filter(
      (calculator) => calculator.status === "published",
    );
    if (calculators.length === 0) continue;
    lines.push("", `## ${category.title}`, "");
    for (const calculator of calculators) {
      const summary = getCalculatorSummary(calculator.slug, rates) ?? calculator.description;
      lines.push(`- [${calculator.title}](${siteConfig.url}/${calculator.slug}): ${summary}`);
    }
  }

  const articles = getPublishedArticles();
  if (articles.length > 0) {
    lines.push("", "## Статьи", "");
    for (const article of articles) {
      lines.push(
        `- [${article.title}](${siteConfig.url}/blog/${article.slug}): ${article.excerpt}`,
      );
    }
  }

  lines.push(
    "",
    "## Optional",
    "",
    `- [Как мы считаем](${siteConfig.url}/kak-schitaem): методика расчётов и источники данных`,
    `- [О проекте](${siteConfig.url}/o-proekte): кто делает сайт и как с нами связаться`,
    "",
  );

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
