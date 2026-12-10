import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  CATEGORIES,
  getCalculatorsByCategory,
  type CategorySlug,
} from "@/lib/calculators/registry";
import { getRatesYear } from "@/lib/calculators/rates";

/** Раздел калькуляторов: «Ипотека», «Долги и штрафы» и т. п. - на него ведут хлебные крошки. */

export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: category.slug }));
}

function findCategory(slug: string) {
  return CATEGORIES.find((category) => category.slug === slug);
}

function publishedIn(slug: CategorySlug) {
  return getCalculatorsByCategory(slug).filter((calculator) => calculator.status === "published");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const category = findCategory(slug);
  if (!category) return {};
  const titles = publishedIn(category.slug).map((calculator) => calculator.shortTitle);
  return buildMetadata({
    title: `${category.title}: калькуляторы ${getRatesYear()}`,
    description: `${category.description}. Бесплатные калькуляторы по формулам из закона: ${titles.join(", ")}.`,
    path: `/kalkulyatory/${category.slug}`,
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category: slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();
  const calculators = publishedIn(category.slug);

  return (
    <>
      <Breadcrumbs items={[{ label: category.title }]} />
      <div className="mx-auto max-w-6xl px-4 py-6">
        <h1 className="text-2xl font-bold sm:text-3xl">{category.title}</h1>
        <p className="mt-3 max-w-2xl text-muted">
          {category.description}. Все калькуляторы бесплатные, без регистрации, считают по формулам
          из действующего закона {getRatesYear()} года и показывают расчёт по шагам.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {calculators.map((calculator) => (
            <Link
              key={calculator.slug}
              href={`/${calculator.slug}`}
              className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:border-accent hover:bg-accent-soft"
            >
              <h2 className="text-lg font-semibold">{calculator.shortTitle}</h2>
              <p className="mt-2 text-sm text-muted">{calculator.description}</p>
            </Link>
          ))}
        </div>

        <h2 className="mt-12 text-lg font-semibold">Другие разделы</h2>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {CATEGORIES.filter(
            (other) => other.slug !== category.slug && publishedIn(other.slug).length > 0,
          ).map((other) => (
            <li key={other.slug}>
              <Link
                href={`/kalkulyatory/${other.slug}`}
                className="block rounded-lg border border-border px-3 py-2 transition-colors hover:border-accent hover:bg-accent-soft"
              >
                {other.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
