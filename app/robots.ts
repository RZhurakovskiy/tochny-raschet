import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site-config";

/**
 * Боты поисковых систем и ИИ-ассистентов, перечисленные явно. Сейчас разрешено всё, кроме
 * служебного API; список нужен, чтобы при необходимости закрыть конкретного бота одной строкой.
 * Бот подчиняется только своей группе правил, поэтому каждая группа повторяет disallow.
 */
const AI_AND_SEARCH_BOTS = [
  // Яндекс: поиск, Нейро и ответы Алисы (YandexAdditional - использование текста в ИИ-ответах).
  "YandexBot",
  "YandexAdditional",
  "YandexAdditionalBot",
  // Google: поиск и AI Overviews (Googlebot), Gemini и обучение моделей (Google-Extended).
  "Googlebot",
  "Google-Extended",
  // Bing: поиск и Copilot; через индекс Bing ищет и ChatGPT.
  "Bingbot",
  // OpenAI: поиск ChatGPT, переходы по ссылкам пользователя, обучение моделей.
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  // Anthropic: поиск Claude, переходы по ссылкам пользователя, обучение моделей.
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  // Perplexity: поисковый индекс и переходы по ссылкам пользователя.
  "PerplexityBot",
  "Perplexity-User",
  // Apple: Siri и Spotlight, обучение моделей Apple Intelligence.
  "Applebot",
  "Applebot-Extended",
  // Common Crawl: открытый архив, на котором обучаются многие модели.
  "CCBot",
];

const DISALLOW = ["/api/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_AND_SEARCH_BOTS, allow: "/", disallow: DISALLOW },
      { userAgent: "*", allow: "/", disallow: DISALLOW },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
