import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/lib/site-config";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { YandexMetrika } from "@/components/YandexMetrika";
import { SiteJsonLd } from "@/components/SiteJsonLd";
import { YandexAdsLoader } from "@/components/YandexAdsLoader";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import { BugReportButton } from "@/components/BugReportButton";
import { AppTour } from "@/components/AppTour";
import { CookieNotice } from "@/components/CookieNotice";
import { RatesProvider } from "@/components/RatesProvider";
import { getRatesYear } from "@/lib/calculators/rates";

/**
 * Страницы перегенерируются не реже раза в час: так 1 января тексты и расчёты сами переходят на
 * значения нового года (МРОТ, предельные базы и т.п., см. lib/calculators/rates.ts) без пересборки.
 */
export const revalidate = 3600;

/**
 * Применяет сохранённую тему до первой отрисовки, чтобы избежать мигания. Варианты в localStorage
 * ("theme"): "light", "dark" или "system" (по настройке устройства). Без сохранённого выбора -
 * как в системе. Те же правила использует ThemeToggle.
 */
const THEME_INIT_SCRIPT = `
  try {
    var theme = localStorage.getItem("theme");
    var dark = theme === "light" || theme === "dark"
      ? theme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
  } catch (e) {
    // localStorage недоступен - всё равно следуем системе.
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      document.documentElement.classList.add("dark");
    }
  }
`;

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} - калькуляторы жизненных задач`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  verification: {
    yandex: siteConfig.yandexVerification,
    google: siteConfig.googleVerification,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Цвет панели браузера на телефоне - под системную тему, как и сам сайт по умолчанию.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#18181b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <SiteJsonLd />
        <AppTour />
        <CookieNotice enabled={Boolean(siteConfig.yandexMetrikaId)} />
        <RouteProgressBar />
        <Header />
        <main className="flex-1">
          <RatesProvider year={getRatesYear()}>{children}</RatesProvider>
        </main>
        <Footer />
        <YandexMetrika />
        <YandexAdsLoader />
        <BugReportButton />
      </body>
    </html>
  );
}
