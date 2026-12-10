import Script from "next/script";
import { siteConfig } from "@/lib/site-config";

export function YandexMetrika() {
  const counterId = siteConfig.yandexMetrikaId;
  if (!counterId) return null;

  return (
    <>
      <Script id="yandex-metrika" strategy="afterInteractive">
        {`
          (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
          m[i].l=1*new Date();
          for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
          k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
          (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");

          // defer: первый просмотр отправляем сами, без query-строки: в ней суммы из
          // калькуляторов (см. analyticsUrl в lib/analytics.ts). Вебвизор выключен: он
          // записывает то, что вводят в поля, то есть доходы, долги и алименты посетителей.
          ym(${counterId}, "init", {
            defer: true,
            clickmap: true,
            trackLinks: true,
            accurateTrackBounce: true,
            webvisor: false
          });
          ym(${counterId}, "hit", location.origin + location.pathname, {
            referer: document.referrer ? document.referrer.split(/[?#]/)[0] : undefined
          });
        `}
      </Script>
      <noscript>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://mc.yandex.ru/watch/${counterId}`}
            style={{ position: "absolute", left: "-9999px" }}
            alt=""
          />
        </div>
      </noscript>
    </>
  );
}
