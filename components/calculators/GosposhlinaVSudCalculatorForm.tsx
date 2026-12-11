"use client";

import {
  Calculator,
  type CalculationResult,
  type CalculatorValues,
  type ResultLine,
} from "@/components/Calculator";
import {
  COURT_FEE_EXEMPT_CLAIM_PART,
  calculateCourtFee,
  type CourtFeeExemption,
} from "@/lib/calculators/gosposhlina";
import { formatCurrency } from "@/lib/format";

const LAW_333_19 = "https://pravo.ppt.ru/kodeks/nk/st-333.19";
const LAW_333_36 = "https://pravo.ppt.ru/kodeks/nk/st-333.36";
/** Судебный приказ выдают по требованиям до 500 000 ₽ (ст. 121 ГПК РФ). */
const COURT_ORDER_LIMIT = 500_000;

const EXEMPTION_NOTES: Record<CourtFeeExemption, string | undefined> = {
  none: undefined,
  labor:
    "Работник по иску о зарплате, компенсациях и других трудовых требованиях пошлину не платит (ст. 393 ТК РФ)",
  alimony: "По искам о взыскании алиментов пошлину не платят (пп. 2 п. 1 ст. 333.36 НК РФ)",
  consumer: `Потребитель при цене иска до ${formatCurrency(COURT_FEE_EXEMPT_CLAIM_PART)} пошлину не платит, при большей - пошлина по шкале минус 25 000 ₽ (пп. 4 п. 3, п. 4 ст. 333.36 НК РФ)`,
  disabled: `Инвалид I или II группы при цене иска до ${formatCurrency(COURT_FEE_EXEMPT_CLAIM_PART)} пошлину не платит, при большей - пошлина по шкале минус 25 000 ₽ (пп. 2 п. 3, п. 4 ст. 333.36 НК РФ)`,
};

function calculate(values: CalculatorValues): CalculationResult {
  const claim = Number(values.claim);
  const exemption = values.exemption as CourtFeeExemption;
  const courtOrder = Boolean(values.courtOrder);

  if (claim <= 0) return { ok: false, error: "Цена иска должна быть больше нуля" };
  if (courtOrder && claim > COURT_ORDER_LIMIT) {
    return {
      ok: false,
      error: `Судебный приказ выдают по требованиям до ${formatCurrency(COURT_ORDER_LIMIT)} - на большую сумму подают иск`,
    };
  }

  const r = calculateCourtFee(claim, exemption, courtOrder);
  const note = EXEMPTION_NOTES[exemption];
  const lines: ResultLine[] = [];

  if (r.fee < r.fullFee) {
    lines.push({ label: "Без льготы было бы", value: formatCurrency(r.fullFee) });
  }
  lines.push({
    label: courtOrder ? "Госпошлина за судебный приказ" : "Госпошлина",
    value: formatCurrency(r.fee),
    hint: r.exempt
      ? note
      : "Если выиграете, суд взыщет её с ответчика пропорционально удовлетворённой части иска (ст. 98 ГПК РФ)",
    emphasis: true,
  });
  if (r.settlementRefund > 0) {
    lines.push({
      label: "Вернут при мировом соглашении",
      value: formatCurrency(r.settlementRefund),
      hint: "70% пошлины, если договоритесь до решения суда первой инстанции (пп. 3 п. 1 ст. 333.40 НК РФ)",
    });
  }

  return {
    ok: true,
    lines,
    breakdown: [
      {
        label: "Пошлина по шкале",
        result: formatCurrency(r.fullFee),
        note: courtOrder ? "За судебный приказ - 50% пошлины по иску" : undefined,
        lawLabel: "пп. 1, 2 п. 1 ст. 333.19 НК РФ",
        lawHref: LAW_333_19,
      },
      ...(r.relief > 0
        ? [
            {
              label: "Льгота",
              formula:
                r.fee > 0
                  ? `${formatCurrency(r.fullFee)} − ${formatCurrency(r.relief)}`
                  : undefined,
              result: formatCurrency(r.fee),
              note,
              lawLabel: "ст. 333.36 НК РФ",
              lawHref: LAW_333_36,
            },
          ]
        : []),
    ],
  };
}

export function GosposhlinaVSudCalculatorForm() {
  return (
    <Calculator
      resultCardTitle="Госпошлина в суд"
      fields={[
        {
          id: "claim",
          type: "number",
          label: "Цена иска",
          unit: "₽",
          min: 0,
          placeholder: "Например, 300 000",
          hint: "Сумма, которую требуете: долг, неустойка, проценты. Судебные расходы и моральный вред в цену иска не входят",
        },
        {
          id: "exemption",
          type: "radio",
          label: "Кто подаёт",
          options: [
            { value: "none", label: "Обычный иск" },
            { value: "labor", label: "Работник: трудовой спор" },
            { value: "alimony", label: "Алименты" },
            { value: "consumer", label: "Потребитель" },
            { value: "disabled", label: "Инвалид I-II группы" },
          ],
          defaultValue: "none",
        },
        {
          id: "courtOrder",
          type: "checkbox",
          label: "Подаю заявление на судебный приказ",
          hint: "Для бесспорных требований до 500 000 ₽ - долг по расписке или договору, зарплата, алименты. Без заседания, пошлина вдвое меньше",
        },
      ]}
      calculate={calculate}
    />
  );
}
