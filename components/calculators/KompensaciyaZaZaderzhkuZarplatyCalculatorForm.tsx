"use client";

import { Calculator, type CalculationResult, type CalculatorValues } from "@/components/Calculator";
import {
  calculateSalaryDelayCompensation,
  countOverdueDays,
  todayInMoscow,
} from "@/lib/calculators/peni";
import {
  CBR_KEY_RATE,
  CBR_KEY_RATE_SINCE,
  SALARY_DELAY_RATE_DIVISOR,
} from "@/lib/calculators/constants";
import { formatCurrency, formatDate } from "@/lib/format";

const DEFAULT_KEY_RATE_PERCENT = Math.round(CBR_KEY_RATE * 10000) / 100;
const KEY_RATE_SINCE_TEXT = CBR_KEY_RATE_SINCE.split("-").reverse().join(".");
const percentText = (value: number, digits: number) => value.toFixed(digits).replace(".", ",");

function calculate(values: CalculatorValues): CalculationResult {
  const amount = Number(values.amount);
  const keyRate = Number(values.keyRatePercent) / 100;
  const divisor = Number(values.divisor) || SALARY_DELAY_RATE_DIVISOR;
  const dueDate = String(values.dueDate);
  const paymentDate = values.paymentDate ? String(values.paymentDate) : todayInMoscow();

  if (amount <= 0) return { ok: false, error: "Сумма долга должна быть больше нуля" };
  const days = countOverdueDays(dueDate, paymentDate);
  if (days <= 0) {
    return {
      ok: true,
      lines: [
        {
          label: "Компенсация",
          value: formatCurrency(0),
          hint: `Выплата ${formatDate(paymentDate)} - не позже срока ${formatDate(dueDate)}, задержки нет`,
          emphasis: true,
        },
      ],
    };
  }

  const compensation = calculateSalaryDelayCompensation(amount, days, keyRate, divisor);
  return {
    ok: true,
    lines: [
      {
        label: "Дней задержки",
        value: `${days} дн.`,
        hint: `С ${formatDate(dueDate)} по ${formatDate(paymentDate)}${values.paymentDate ? "" : " (сегодня)"}: день срока не считается, день выплаты считается`,
      },
      {
        label: "За день",
        value: `${percentText((keyRate / divisor) * 100, 4)}%`,
        hint: `1/${divisor} ключевой ставки ЦБ - это ${formatCurrency((amount * keyRate) / divisor)} в день`,
      },
      { label: "Компенсация", value: formatCurrency(compensation), emphasis: true },
      { label: "Всего к выплате", value: formatCurrency(amount + compensation) },
    ],
    breakdown: [
      {
        label: "Компенсация",
        formula: `${formatCurrency(amount)} × ${percentText(keyRate * 100, 2)}% / ${divisor} × ${days}`,
        result: formatCurrency(compensation),
        note: "Работодатель платит её сам, без заявления, даже если задержка не по его вине",
        lawLabel: "ст. 236 ТК РФ",
        lawHref: "https://pravo.ppt.ru/kodeks/tk/st-236",
      },
    ],
  };
}

export function KompensaciyaZaZaderzhkuZarplatyCalculatorForm() {
  return (
    <Calculator
      resultCardTitle="Компенсация за задержку"
      fields={[
        {
          id: "amount",
          type: "number",
          label: "Сколько не выплатили",
          unit: "₽",
          min: 0,
          placeholder: "Например, 50 000",
          hint: "Сумма на руки, после удержания НДФЛ: зарплата, отпускные или расчёт при увольнении",
        },
        {
          id: "dueDate",
          type: "date",
          label: "Когда должны были выплатить",
          min: "2000-01-01",
          hint: "Дата зарплаты из трудового договора; при увольнении - последний рабочий день",
        },
        {
          id: "paymentDate",
          type: "date",
          label: "Когда выплатили (необязательно)",
          min: "2000-01-01",
          required: false,
          hint: "Если ещё не выплатили - оставьте пустым, посчитаем по сегодняшний день",
        },
        {
          id: "keyRatePercent",
          type: "number",
          label: "Ключевая ставка ЦБ",
          unit: "%",
          min: 0,
          max: 50,
          defaultValue: DEFAULT_KEY_RATE_PERCENT,
          hint: `Предзаполнена ставка, действующая с ${KEY_RATE_SINCE_TEXT} (${String(DEFAULT_KEY_RATE_PERCENT).replace(".", ",")}%) — сверьтесь на cbr.ru`,
        },
        {
          id: "divisor",
          type: "radio",
          label: "Размер компенсации",
          options: [
            { value: "150", label: "1/150 ставки - по закону" },
            { value: "100", label: "1/100 - по договору" },
          ],
          defaultValue: "150",
          hint: "Больший размер бывает, только если он записан в трудовом или коллективном договоре",
        },
      ]}
      calculate={calculate}
    />
  );
}
