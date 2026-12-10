import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site-config";
import {
  CATEGORIES,
  getCalculatorsByCategory,
  getPublishedCalculators,
} from "@/lib/calculators/registry";
import { getPublishedArticles } from "@/lib/articles/registry";
import { RATES_UPDATED_AT } from "@/lib/calculators/constants";
import { getContentModifiedAt } from "@/lib/content-dates";

// Даты изменения зависят от расчётного года - пересобираем вместе со страницами.
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: siteConfig.url,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteConfig.url}/o-proekte`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteConfig.url}/kak-schitaem`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteConfig.url}/politika-konfidencialnosti`,
      changeFrequency: "yearly",
      priority: 0.1,
    },
    {
      url: `${siteConfig.url}/blog`,
      changeFrequency: "weekly",
      priority: 0.5,
    },
  ];

  const calculatorPages: MetadataRoute.Sitemap = getPublishedCalculators().map((calculator) => ({
    url: `${siteConfig.url}/${calculator.slug}`,
    lastModified: getContentModifiedAt(RATES_UPDATED_AT),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.filter((category) =>
    getCalculatorsByCategory(category.slug).some((calculator) => calculator.status === "published"),
  ).map((category) => ({
    url: `${siteConfig.url}/kalkulyatory/${category.slug}`,
    lastModified: getContentModifiedAt(RATES_UPDATED_AT),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const articlePages: MetadataRoute.Sitemap = getPublishedArticles().map((article) => ({
    url: `${siteConfig.url}/blog/${article.slug}`,
    lastModified: article.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticPages, ...categoryPages, ...calculatorPages, ...articlePages];
}
