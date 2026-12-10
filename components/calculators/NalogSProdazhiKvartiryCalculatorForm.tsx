"use client";

import {
  Calculator,
  type CalculationResult,
  type CalculatorValues,
  type ResultLine,
} from "@/components/Calculator";
import {
  CADASTRAL_SHARE,
  SALE_DEDUCTION,
  calculateSaleTax,
} from "@/lib/calculators/nalog-s-prodazhi";
import { todayInMoscow } from "@/lib/calculators/peni";
import { formatCurrency, formatDate } from "@/lib/format";

const LAW_217_1 = "https://pravo.ppt.ru/kodeks/nk/st-217.1";
const LAW_220 = "https://pravo.ppt.ru/kodeks/nk/st-220";

const zeroTax = (hint: string): CalculationResult => ({
  ok: true,
  lines: [{ label: "Налог", value: formatCurrency(0), hint, emphasis: true }],
});

function calculate(values: CalculatorValues): CalculationResult {
  const salePrice = Number(values.salePrice);
  const ownedSince = String(values.ownedSince);
  const saleDate = values.saleDate ? String(values.saleDate) : todayInMoscow();

  if (salePrice <= 0) return { ok: false, error: "Цена продажи должна быть больше нуля" };
  if (saleDate < ownedSince) {
    return {
      ok: false,
      error: "Дата продажи должна быть позже даты, с которой вы владеете жильём",
    };
  }
  if (values.familyWithChildren) {
    return zeroTax(
      "Семья с двумя и более детьми не платит налог при любом сроке владения, если в год продажи или до 30 апреля следующего года купила жильё больше по площади или кадастровой стоимости, кадастровая стоимость проданного - не больше 50 млн ₽ и у семьи нет более 50% в другом жилье, которое больше нового (п. 2.1 ст. 217.1 НК РФ)",
    );
  }

  const r = calculateSaleTax({
    salePrice,
    cadastralValue: Number(values.cadastralValue) || 0,
    purchaseCost: Number(values.purchaseCost) || 0,
    ownedSince,
    saleDate,
    shortTerm: Boolean(values.shortTerm),
  });

  if (r.exempt) {
    return zeroTax(
      `Владели не меньше ${r.minYears} лет - продавать без налога можно с ${formatDate(r.freeFrom)}. Декларацию 3-НДФЛ подавать не нужно`,
    );
  }

  const lines: ResultLine[] = [
    {
      label: "Без налога можно продать с",
      value: formatDate(r.freeFrom),
      hint: `Минимальный срок владения - ${r.minYears} ${r.minYears === 3 ? "года" : "лет"}. Если сделку можно отложить, налога не будет`,
    },
    {
      label: "Доход для налога",
      value: formatCurrency(r.income),
      hint: r.cadastralApplied
        ? `Цена договора меньше ${CADASTRAL_SHARE * 100}% кадастровой стоимости - доход считают от кадастра`
        : undefined,
    },
    {
      label: r.deductionKind === "expenses" ? "Минус расходы на покупку" : "Минус вычет",
      value: formatCurrency(r.deduction),
      hint:
        r.deductionKind === "expenses"
          ? `Расходы больше ${formatCurrency(SALE_DEDUCTION)} - выгоднее вычесть их, нужны договор и платёжные документы`
          : `Вычет ${formatCurrency(SALE_DEDUCTION)} - один на все объекты жилья, проданные за год`,
    },
    { label: "Налоговая база", value: formatCurrency(r.base) },
    {
      label: "Налог",
      value: formatCurrency(r.tax),
      emphasis: true,
      hint:
        r.tax > 0
          ? "13%, с базы сверх 2 400 000 ₽ - 15%. Заплатить до 15 июля следующего года"
          : "Налога нет, но декларацию 3-НДФЛ нужно подать до 30 апреля следующего года, иначе налоговая начислит налог сама",
    },
  ];
  if (r.tax > 0) {
    lines.push({
      label: "Может покрыть вычет за новое жильё",
      value: `до ${formatCurrency(Math.min(r.tax, 260_000))}`,
      hint: "Если покупаете другое жильё, вычет за покупку (до 260 000 ₽) засчитывается в налог с продажи в той же декларации",
    });
  }

  return {
    ok: true,
    lines,
    breakdown: [
      {
        label: "Срок владения",
        formula: `${formatDate(ownedSince)} + ${r.minYears} ${r.minYears === 3 ? "года" : "лет"}`,
        result: formatDate(r.freeFrom),
        note: `Продажа ${formatDate(saleDate)} - раньше этой даты`,
        lawLabel: "ст. 217.1 НК РФ",
        lawHref: LAW_217_1,
      },
      {
        label: "Налоговая база",
        formula: `${formatCurrency(r.income)} − ${formatCurrency(r.deduction)}`,
        result: formatCurrency(r.base),
        lawLabel: "пп. 1, 2 п. 2 ст. 220 НК РФ",
        lawHref: LAW_220,
      },
      {
        label: "НДФЛ",
        formula:
          r.base > 2_400_000
            ? `2 400 000 ₽ × 13% + ${formatCurrency(r.base - 2_400_000)} × 15%`
            : `${formatCurrency(r.base)} × 13%`,
        result: formatCurrency(r.tax),
        note: "С 2025 года доход от продажи имущества облагается отдельно от зарплаты (п. 1.1 ст. 224 НК РФ)",
      },
    ],
  };
}

export function NalogSProdazhiKvartiryCalculatorForm() {
  return (
    <Calculator
      resultCardTitle="Налог с продажи жилья"
      fields={[
        {
          id: "salePrice",
          type: "number",
          label: "Цена продажи",
          unit: "₽",
          min: 0,
          placeholder: "Например, 6 000 000",
          hint: "Сумма по договору купли-продажи",
        },
        {
          id: "purchaseCost",
          type: "number",
          label: "За сколько покупали",
          unit: "₽",
          min: 0,
          defaultValue: 0,
          hint: "Если есть договор и платёжки. Нет документов, наследство или подарок - оставьте 0",
        },
        {
          id: "ownedSince",
          type: "date",
          label: "С какой даты владеете",
          min: "1990-01-01",
          hint: "Дата регистрации права в выписке ЕГРН. Наследство - день смерти наследодателя, новостройка по ДДУ - день полной оплаты по договору",
        },
        {
          id: "saleDate",
          type: "date",
          label: "Дата продажи (необязательно)",
          min: "1990-01-01",
          required: false,
          hint: "Дата регистрации перехода права к покупателю. Пусто - считаем по сегодня",
        },
        {
          id: "cadastralValue",
          type: "number",
          label: "Кадастровая стоимость",
          unit: "₽",
          min: 0,
          defaultValue: 0,
          hint: "На 1 января года продажи - есть в выписке ЕГРН и на сайте Росреестра. Не знаете - оставьте 0",
        },
        {
          id: "shortTerm",
          type: "checkbox",
          label: "Достаточно 3 лет владения",
          hint: "Единственное жильё на день продажи (новое, купленное не раньше чем за 90 дней до продажи, не считается), наследство или дар от члена семьи или близкого родственника, приватизация, рента",
        },
        {
          id: "familyWithChildren",
          type: "checkbox",
          label: "Семья с двумя и более детьми покупает жильё больше",
          hint: "Дети до 18 лет (до 24 при очном обучении); новое жильё - в год продажи или до 30 апреля следующего",
        },
      ]}
      calculate={calculate}
    />
  );
}
