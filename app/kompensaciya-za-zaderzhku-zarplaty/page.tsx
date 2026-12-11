import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/seo";
import { getCalculatorBySlug } from "@/lib/calculators/registry";
import { CalculatorPageLayout } from "@/components/CalculatorPageLayout";
import { ContentSection } from "@/components/ContentSection";
import { LawLink } from "@/components/LawLink";
import { KompensaciyaZaZaderzhkuZarplatyCalculatorForm } from "@/components/calculators/KompensaciyaZaZaderzhkuZarplatyCalculatorForm";
import { CBR_KEY_RATE } from "@/lib/calculators/constants";
import { getRatesYear } from "@/lib/calculators/rates";
import { formatCurrency } from "@/lib/format";

const calculator = getCalculatorBySlug("kompensaciya-za-zaderzhku-zarplaty")!;
const LAW = "https://pravo.ppt.ru/kodeks/tk/st-236";
const rateText = `${String(Math.round(CBR_KEY_RATE * 10000) / 100).replace(".", ",")}%`;
const compensation = (amount: number, days: number) =>
  formatCurrency((amount * CBR_KEY_RATE * days) / 150);

export function generateMetadata(): Metadata {
  const year = getRatesYear();
  return buildMetadata({
    title: `Компенсация за задержку зарплаты ${year} - калькулятор по ст. 236 ТК`,
    description: `Бесплатный калькулятор компенсации за задержку зарплаты, отпускных и расчёта при увольнении ${year}: 1/150 ключевой ставки ЦБ за каждый день, расчёт по датам.`,
    path: "/kompensaciya-za-zaderzhku-zarplaty",
  });
}

export default function KompensaciyaZaZaderzhkuZarplatyPage() {
  return (
    <CalculatorPageLayout
      calculator={calculator}
      updatedAt="2026-12-10"
      sourceLabel="ст. 236 ТК РФ"
      sourceUrl={LAW}
      faq={[
        {
          question: "Сколько должен заплатить работодатель за задержку зарплаты?",
          answer: `Не меньше 1/150 ключевой ставки ЦБ от невыплаченной суммы за каждый день задержки (ст. 236 ТК РФ). При ставке ${rateText} задержка 50 000 ₽ на месяц стоит работодателю ${compensation(50_000, 30)}. Трудовой или коллективный договор может установить больший размер.`,
        },
        {
          question: "Нужно ли просить компенсацию?",
          answer:
            "Нет. Работодатель обязан начислить её сам и выплатить вместе с долгом, даже если задержка произошла не по его вине - например, банк не провёл платёж. Если не заплатил - можно пожаловаться в трудинспекцию или взыскать через суд.",
        },
        {
          question: "За какие выплаты положена компенсация?",
          answer:
            "За любые выплаты по трудовому договору: зарплату и аванс, отпускные (их должны перечислить за 3 дня до отпуска), расчёт при увольнении (в последний рабочий день, ст. 140 ТК РФ), больничный от работодателя.",
        },
        {
          question: "С какого дня считается задержка?",
          answer:
            "Со следующего дня после установленного срока выплаты по день фактического расчёта включительно. Если день зарплаты выпал на выходной, платить нужно накануне - тогда задержка начинается уже со дня, на который пришёлся выходной.",
        },
        {
          question: "Компенсацию считают от суммы до НДФЛ или после?",
          answer:
            "В ст. 236 ТК это прямо не сказано: там - «не выплаченные в срок суммы». На практике компенсацию считают от суммы к выплате, то есть после удержания НДФЛ, - так считает и калькулятор. Облагается ли НДФЛ сама компенсация - вопрос спорный, позиция Минфина и судов менялась. Калькулятор показывает сумму до возможного удержания налога.",
        },
        {
          question: "Что делать, если зарплату задерживают больше 15 дней?",
          answer:
            "Можно письменно уведомить работодателя и не выходить на работу, пока долг не погасят (ст. 142 ТК РФ). За это время сохраняется средний заработок. Параллельно стоит написать в трудинспекцию: за задержку зарплаты работодателя штрафуют.",
        },
      ]}
      explanation={
        <>
          <ContentSection title="Формула компенсации">
            <p>
              Компенсация = невыплаченная сумма × ключевая ставка ЦБ / 150 × дни задержки (
              <LawLink href={LAW}>ст. 236 ТК РФ</LawLink>). Это минимум: трудовой договор,
              коллективный договор или локальный акт могут установить больший размер, например 1/100
              ставки. Меньше закона - нельзя.
            </p>
          </ContentSection>
          <ContentSection title="Пример расчёта" highlight>
            <p>
              Зарплату 50 000 ₽ должны были выплатить 10 ноября, а выплатили 10 декабря. Задержка -
              30 дней: с 11 ноября по 10 декабря. При ставке {rateText} компенсация = 50 000 ×{" "}
              {rateText} / 150 × 30 = {compensation(50_000, 30)}.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Долг</th>
                  <th>Дней задержки</th>
                  <th>Компенсация</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>30 000 ₽</td>
                  <td>10</td>
                  <td>{compensation(30_000, 10)}</td>
                </tr>
                <tr>
                  <td>50 000 ₽</td>
                  <td>30</td>
                  <td>{compensation(50_000, 30)}</td>
                </tr>
                <tr>
                  <td>100 000 ₽</td>
                  <td>60</td>
                  <td>{compensation(100_000, 60)}</td>
                </tr>
              </tbody>
            </table>
          </ContentSection>
          <ContentSection title="Ограничения расчёта">
            <p>
              Калькулятор считает по одной ставке ЦБ за весь период. Если ставка менялась во время
              задержки, точный расчёт делается по частям: дни до изменения - по старой ставке, после
              - по новой. Если долг гасили частями, посчитайте каждую часть отдельно со своей датой
              выплаты. Для налогов и ЖКХ действуют другие доли ставки - их считает{" "}
              <Link href="/peni">калькулятор пени</Link>.
            </p>
          </ContentSection>
          <ContentSection title="Что делать дальше" highlight>
            <ol>
              <li>
                Напишите работодателю заявление о выплате долга и компенсации - копию с отметкой о
                получении оставьте себе.
              </li>
              <li>
                Не заплатили - подайте жалобу в трудинспекцию через Госуслуги или
                онлайнинспекция.рф. При задержке больше 15 дней можно приостановить работу (ст. 142
                ТК РФ).
              </li>
              <li>
                Обратиться в суд за невыплаченной зарплатой и компенсацией можно в течение года со
                дня, когда её должны были выплатить (ст. 392 ТК РФ). Сколько положено при
                увольнении, посчитает{" "}
                <Link href="/vyplaty-pri-sokraschenii">калькулятор выплат при увольнении</Link>.
              </li>
            </ol>
          </ContentSection>
        </>
      }
    >
      <KompensaciyaZaZaderzhkuZarplatyCalculatorForm />
    </CalculatorPageLayout>
  );
}
