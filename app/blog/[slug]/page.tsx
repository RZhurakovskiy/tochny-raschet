import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import { buildMetadata } from "@/lib/seo";
import { ArticlePageLayout } from "@/components/ArticlePageLayout";
import { ARTICLES, getArticleBySlug } from "@/lib/articles/registry";
import { SokraschenieContent } from "@/components/articles/SokraschenieContent";
import { DekretIPosobiyaContent } from "@/components/articles/DekretIPosobiyaContent";
import { SamozanyatostVsTrudContent } from "@/components/articles/SamozanyatostVsTrudContent";
import type { FaqItem } from "@/components/Faq";
import { getRates } from "@/lib/calculators/rates";
import { formatKopecks } from "@/lib/format";

const ARTICLE_CONTENT: Record<string, ComponentType> = {
  "sokraschenie-shtata": SokraschenieContent,
  "dekret-i-posobiya-na-rebenka": DekretIPosobiyaContent,
  "samozanyatost-vs-trudovoy-dogovor": SamozanyatostVsTrudContent,
};

/** Функция, а не константа: цифры в ответах берутся из значений текущего расчётного года. */
function getArticleFaq(slug: string): FaqItem[] {
  const rates = getRates();
  const faq: Record<string, FaqItem[]> = {
    "sokraschenie-shtata": [
      {
        question: "За сколько дней должны предупредить о сокращении?",
        answer:
          "Не менее чем за 2 месяца до увольнения, письменно (ст. 180 ТК РФ). При массовом сокращении - за 3 месяца. Работодатель может уволить раньше только с вашего письменного согласия, и тогда обязан доплатить средний заработок за оставшееся до истечения срока время.",
      },
      {
        question: "Может ли работодатель просто выбрать, кого сократить?",
        answer:
          "Нет, не полностью произвольно. При равной производительности труда и квалификации закон обязывает учитывать преимущественное право отдельных категорий сотрудников остаться на работе (ст. 179 ТК РФ) - например, семейных с двумя и более иждивенцами.",
      },
      {
        question: "Компенсация за отпуск и выходное пособие - это одно и то же?",
        answer:
          "Нет, это две разные выплаты по разным статьям ТК РФ. Компенсация за отпуск (ст. 127 ТК РФ) положена при любом увольнении, по любой причине. Выходное пособие (ст. 178 ТК РФ) - только при сокращении штата или ликвидации организации.",
      },
      {
        question: "Что делать, если деньги не пришли в день увольнения?",
        answer:
          "По закону начинает капать компенсация за задержку - не менее 1/150 ключевой ставки ЦБ от невыплаченной суммы за каждый день (ст. 236 ТК РФ), автоматически, без отдельного заявления. Если задержка длится долго, стоит обратиться в трудовую инспекцию.",
      },
    ],
    "dekret-i-posobiya-na-rebenka": [
      {
        question:
          "Отпуск по уходу за ребёнком можно взять до 3 лет, а пособие платят только до 1,5 - как так?",
        answer:
          "Это два разных права. Место за вами и запись в трудовой книжке о нахождении в отпуске по уходу сохраняются до 3 лет ребёнка. А ежемесячная денежная выплата (40% среднего заработка) идёт только до 1,5 лет - с 1,5 до 3 лет отпуск есть, но эта конкретная выплата прекращается.",
      },
      {
        question: "Пособие по уходу считается так же, как декретные?",
        answer: `Похоже, но не так же. Оба используют средний дневной заработок за 2 предыдущих года, но декретные - это 100% от него за фиксированное число дней, а пособие по уходу - 40% от среднего заработка в месяц, с собственными минимумом и максимумом (${formatKopecks(rates.minChildCareAllowance)} - ${formatKopecks(rates.maxChildCareAllowance)} ₽ в ${rates.year} году).`,
      },
      {
        question: "Вычет на детей действует, только пока я в декрете?",
        answer:
          "Нет, наоборот - в отпуске по уходу вычет применять не к чему, потому что нет облагаемого НДФЛ дохода. Вычет работает всё время, пока у вас есть зарплата и ребёнку не исполнилось 18 (24 при очной учёбе) - в том числе долгие годы после того, как декрет давно закончился.",
      },
    ],
    "samozanyatost-vs-trudovoy-dogovor": [
      {
        question: "Можно ли совмещать самозанятость и трудовой договор?",
        answer:
          "Да, можно быть одновременно наёмным сотрудником по одной деятельности и самозанятым по другой (например, продавать своё хендмейд-творчество). Единственное существенное ограничение — доходы от текущего работодателя (и от бывшего, если уволились менее 2 лет назад) под НПД не подпадают, их всё равно облагают обычным НДФЛ.",
      },
      {
        question: "Есть ли у самозанятого пенсия вообще, если не платить добровольные взносы?",
        answer:
          "Право на социальную пенсию по старости сохраняется в любом случае, но она назначается позже обычного возраста и обычно меньше страховой. Без добровольных взносов в СФР страховой стаж и пенсионные баллы за периоды самозанятости не копятся вообще.",
      },
      {
        question: "Почему больничный для самозанятых работает не сразу после первого взноса?",
        answer:
          "Так устроен сам эксперимент СФР 2026–2028 годов: первые 6 месяцев после начала уплаты взносов пособие не платят совсем, следующие полгода — 70% от выбранной страховой суммы, и только после года непрерывных взносов — 100%. Это защита от того, чтобы оформлять взнос уже зная о будущей болезни.",
      },
      {
        question: "НПД можно применять к любому виду дохода?",
        answer:
          "Нет. Под НПД не подпадают, например, продажа подакцизных и маркированных товаров, перепродажа чужих товаров, добыча полезных ископаемых и ряд других видов деятельности из закрытого перечня в законе № 422-ФЗ. Также есть годовой лимит дохода 2,4 млн ₽ — после превышения нужно переходить на другой налоговый режим.",
      },
    ],
  };
  return faq[slug] ?? [];
}

export async function generateStaticParams() {
  return ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) return {};

  return buildMetadata({
    title: article.title,
    description: article.metaDescription,
    path: `/blog/${article.slug}`,
  });
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  const Content = ARTICLE_CONTENT[slug];
  if (!article || !Content) notFound();

  return (
    <ArticlePageLayout article={article} faq={getArticleFaq(slug)}>
      <Content />
    </ArticlePageLayout>
  );
}
