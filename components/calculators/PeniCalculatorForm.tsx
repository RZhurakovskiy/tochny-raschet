"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calculator,
  type BreakdownStep,
  type CalculationResult,
  type CalculatorValues,
  type ResultLine,
} from "@/components/Calculator";
import {
  calculateTaxPenalty,
  calculateUtilityPenalty,
  countOverdueDays,
  todayInMoscow,
  type UtilityPenaltyCalculation,
} from "@/lib/calculators/peni";
import { CBR_KEY_RATE, CBR_KEY_RATE_SINCE } from "@/lib/calculators/constants";
import { useRates } from "@/components/RatesProvider";
import { formatCurrency, formatDate } from "@/lib/format";

/** Пошаговый разбор пени по ЖКХ - для блока "Показать расчёт по шагам" (налоговый режим проще, без него). */
function buildUtilityBreakdown(debt: number, result: UtilityPenaltyCalculation): BreakdownStep[] {
  const {
    daysAtOneThreeHundredth,
    daysAtOneHundredThirtieth,
    penaltyAtOneThreeHundredth,
    penaltyAtOneHundredThirtieth,
    totalPenalty,
    effectiveKeyRate,
    rateCapped,
  } = result;

  const steps: BreakdownStep[] = [
    {
      label: "Ставка для расчёта",
      result: `${percentText(effectiveKeyRate * 100, 2)}%`,
      note: rateCapped ? "Применён потолок 9,5% (действует до 01.01.2027)" : undefined,
      lawLabel: "ст. 155 ЖК РФ",
      lawHref: "https://pravo.ppt.ru/kodeks/zhk/st-155",
    },
  ];

  if (daysAtOneThreeHundredth > 0) {
    steps.push({
      label: `31-90 день (1/300 ставки): ${daysAtOneThreeHundredth} дн.`,
      formula: `${formatCurrency(debt)} × ${percentText(effectiveKeyRate * 100, 2)}% / 300 × ${daysAtOneThreeHundredth}`,
      result: formatCurrency(penaltyAtOneThreeHundredth),
    });
  }

  if (daysAtOneHundredThirtieth > 0) {
    steps.push({
      label: `С 91-го дня (1/130 ставки): ${daysAtOneHundredThirtieth} дн.`,
      formula: `${formatCurrency(debt)} × ${percentText(effectiveKeyRate * 100, 2)}% / 130 × ${daysAtOneHundredThirtieth}`,
      result: formatCurrency(penaltyAtOneHundredThirtieth),
    });
  }

  steps.push({
    label: "Итого пеня",
    formula:
      daysAtOneHundredThirtieth > 0
        ? `${formatCurrency(penaltyAtOneThreeHundredth)} + ${formatCurrency(penaltyAtOneHundredThirtieth)}`
        : undefined,
    result: formatCurrency(totalPenalty),
  });

  return steps;
}

// Math.round убирает погрешность плавающей точки (0.14 * 100 === 14.000000000000002 в JS).
const DEFAULT_KEY_RATE_PERCENT = Math.round(CBR_KEY_RATE * 10000) / 100;
/** "2026-07-27" → "27.07.2026" */
const KEY_RATE_SINCE_TEXT = CBR_KEY_RATE_SINCE.split("-").reverse().join(".");
const toPercent = (rate: number) => Math.round(rate * 10000) / 100;
/** 9.5 -> "9,5", с digits - фиксированное число знаков: (9.5, 2) -> "9,50". */
const percentText = (value: number, digits?: number) =>
  (digits === undefined ? String(value) : value.toFixed(digits)).replace(".", ",");

const rateField = {
  id: "keyRatePercent",
  type: "number" as const,
  label: "Ключевая ставка ЦБ",
  unit: "%",
  min: 0,
  max: 50,
  defaultValue: DEFAULT_KEY_RATE_PERCENT,
  hint: `Предзаполнена ставка, действующая с ${KEY_RATE_SINCE_TEXT} (${String(DEFAULT_KEY_RATE_PERCENT).replace(".", ",")}%) — сверьтесь на cbr.ru`,
};

const debtField = {
  id: "debt",
  type: "number" as const,
  label: "Сумма долга",
  unit: "₽",
  min: 0,
  placeholder: "Например, 15 000",
};

// Человек знает даты - когда надо было заплатить и когда заплатил, - а не число дней просрочки.
const dueDateField = {
  id: "dueDate",
  type: "date" as const,
  label: "Последний день срока оплаты",
  min: "2000-01-01",
  hint: "Для ЖКХ обычно 10-е число месяца, следующего за расчётным",
};

const paymentDateField = {
  id: "paymentDate",
  type: "date" as const,
  label: "Дата оплаты (необязательно)",
  min: "2000-01-01",
  required: false,
  hint: "Если ещё не заплатили - оставьте пустым, посчитаем по сегодняшний день",
};

const dateFields = [dueDateField, paymentDateField];

type Overdue = { days: number; line: ResultLine } | { result: CalculationResult };

/** Дни просрочки по датам из формы и строка результата с ними. */
function overdueFromDates(values: CalculatorValues): Overdue {
  const dueDate = String(values.dueDate);
  const paymentDate = values.paymentDate ? String(values.paymentDate) : todayInMoscow();
  const days = countOverdueDays(dueDate, paymentDate);
  if (days <= 0) {
    return {
      result: {
        ok: true,
        lines: [
          {
            label: "Пеня",
            value: formatCurrency(0),
            hint: `Оплата ${formatDate(paymentDate)} - не позже срока ${formatDate(dueDate)}, просрочки нет`,
            emphasis: true,
          },
        ],
      },
    };
  }
  return {
    days,
    line: {
      label: "Дней просрочки",
      value: `${days} дн.`,
      hint: `С ${formatDate(dueDate)} по ${formatDate(paymentDate)}${values.paymentDate ? "" : " (сегодня)"}: день срока не считается, день оплаты считается`,
    },
  };
}

function taxCalculate(values: CalculatorValues): CalculationResult {
  const debt = Number(values.debt);
  const keyRate = Number(values.keyRatePercent) / 100;

  if (debt <= 0) return { ok: false, error: "Сумма долга должна быть больше нуля" };
  const overdue = overdueFromDates(values);
  if ("result" in overdue) return overdue.result;
  const { days } = overdue;

  const penalty = calculateTaxPenalty(debt, days, keyRate);

  return {
    ok: true,
    lines: [
      overdue.line,
      {
        label: "Дневная ставка пени",
        value: `${percentText((keyRate / 300) * 100, 4)}%`,
        hint: "1/300 ключевой ставки ЦБ - для физлиц не зависит от длительности просрочки",
      },
      { label: "Пеня к уплате", value: formatCurrency(penalty), emphasis: true },
    ],
  };
}

function utilityCalculate(values: CalculatorValues, cap: number | null): CalculationResult {
  const debt = Number(values.debt);
  const keyRate = Number(values.keyRatePercent) / 100;

  if (debt <= 0) return { ok: false, error: "Сумма долга должна быть больше нуля" };
  const overdue = overdueFromDates(values);
  if ("result" in overdue) return overdue.result;
  const { days } = overdue;

  if (days <= 30) {
    return {
      ok: true,
      lines: [
        overdue.line,
        {
          label: "Пеня",
          value: formatCurrency(0),
          hint: "Первые 30 дней просрочки пеня по ЖКХ не начисляется",
        },
      ],
    };
  }

  const utilityResult = calculateUtilityPenalty(debt, days, keyRate, cap);
  const {
    daysAtOneThreeHundredth,
    daysAtOneHundredThirtieth,
    penaltyAtOneThreeHundredth,
    penaltyAtOneHundredThirtieth,
    totalPenalty,
    effectiveKeyRate,
    rateCapped,
  } = utilityResult;

  const lines: ResultLine[] = [
    overdue.line,
    {
      label: "Ставка для расчёта ЖКХ",
      value: `${percentText(effectiveKeyRate * 100, 2)}%`,
      hint:
        cap === null
          ? "Потолок 9,5% по ПП РФ № 329 действовал до 01.01.2027 - теперь берётся ставка ЦБ без ограничения"
          : rateCapped
            ? `До 01.01.2027 по ПП РФ № 329 берётся min(ставка ЦБ, ${percentText(toPercent(cap))}%)`
            : `Потолок ${percentText(toPercent(cap))}% не сработал — введённая ставка ниже или равна ему`,
    },
    { label: "Дней без пени (1–30)", value: `${Math.min(days, 30)} дн.` },
    {
      label: "Пеня по ставке 1/300 (31–90 день)",
      value: formatCurrency(penaltyAtOneThreeHundredth),
      hint: `${daysAtOneThreeHundredth} дн. просрочки в этом периоде`,
    },
  ];

  if (daysAtOneHundredThirtieth > 0) {
    lines.push({
      label: "Пеня по ставке 1/130 (с 91-го дня)",
      value: formatCurrency(penaltyAtOneHundredThirtieth),
      hint: `${daysAtOneHundredThirtieth} дн. просрочки в этом периоде`,
    });
  }

  lines.push({ label: "Итого пеня", value: formatCurrency(totalPenalty), emphasis: true });

  return { ok: true, lines, breakdown: buildUtilityBreakdown(debt, utilityResult) };
}

export function PeniCalculatorForm() {
  const rates = useRates();
  const [mode, setMode] = useState<"tax" | "utility">("tax");
  const isFirstRender = useRef(true);

  // Восстанавливает режим из ссылки (?mode=utility), если она была расшарена в этом состоянии.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- чтение URL возможно только на клиенте
    if (params.get("mode") === "utility") setMode("utility");
  }, []);

  // Сохраняет текущий режим в URL, не трогая параметры полей - их пишет сам <Calculator>.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.set("mode", mode);
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [mode]);

  return (
    <div>
      {/* Вкладки по образцу WAI-ARIA: стрелки переключают вид пени, Tab ведёт сразу в форму. */}
      <div
        className="mb-4 flex gap-2 text-sm"
        role="tablist"
        aria-label="Вид пени"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const next = mode === "tax" ? "utility" : "tax";
          setMode(next);
          document.getElementById(`peni-tab-${next}`)?.focus();
        }}
      >
        <button
          type="button"
          role="tab"
          id="peni-tab-tax"
          aria-selected={mode === "tax"}
          aria-controls="peni-panel"
          tabIndex={mode === "tax" ? 0 : -1}
          onClick={() => setMode("tax")}
          className={`rounded-lg px-3 py-2 transition-colors ${
            mode === "tax"
              ? "bg-accent text-accent-foreground"
              : "border border-border hover:border-accent"
          }`}
        >
          Пеня по налогам
        </button>
        <button
          type="button"
          role="tab"
          id="peni-tab-utility"
          aria-selected={mode === "utility"}
          aria-controls="peni-panel"
          tabIndex={mode === "utility" ? 0 : -1}
          onClick={() => setMode("utility")}
          className={`rounded-lg px-3 py-2 transition-colors ${
            mode === "utility"
              ? "bg-accent text-accent-foreground"
              : "border border-border hover:border-accent"
          }`}
        >
          Пеня по ЖКХ
        </button>
      </div>

      <div role="tabpanel" id="peni-panel" aria-labelledby={`peni-tab-${mode}`}>
        {mode === "tax" ? (
          <Calculator
            key="tax"
            historyId="tax"
            modeParams={{ mode: "tax" }}
            resultCardTitle="Пеня по налогам"
            fields={[debtField, ...dateFields, rateField]}
            calculate={taxCalculate}
          />
        ) : (
          <Calculator
            key="utility"
            historyId="utility"
            modeParams={{ mode: "utility" }}
            resultCardTitle="Пеня по ЖКХ"
            fields={[debtField, ...dateFields, rateField]}
            calculate={(values) => utilityCalculate(values, rates.utilityPenaltyKeyRateCap)}
          />
        )}
      </div>
    </div>
  );
}
