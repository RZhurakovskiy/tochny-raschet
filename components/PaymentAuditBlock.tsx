"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { NumberInput } from "@/components/NumberInput";
import { AUDIT_CLOSE_SHARE, checkPayment } from "@/lib/calculators/audit";
import { formatCurrency } from "@/lib/format";

export type PaymentAudit = {
  /** Сколько положено на руки по расчёту. */
  expected: number;
  /** Что сверяем, в винительном падеже: «отпускные», «пособие», «компенсацию». */
  subject: string;
  /** Частые причины, по которым бухгалтерия насчитала меньше. */
  reasons: string[];
  /** Пояснение, если деньги приходят несколькими платежами (больничный: работодатель и СФР). */
  paidInParts?: string;
  /** Допуск «почти совпадает», доля суммы. По умолчанию 1%; шире - где наш расчёт упрощённый. */
  closeShare?: number;
  /** Почему расхождение в пределах допуска - не повод для тревоги. */
  closeNote?: string;
};

/**
 * «Проверьте свою выплату»: человек вводит, сколько ему пришло, и видит, совпадает ли это с
 * расчётом, а если нет - почему так бывает и что делать. Сумма остаётся только на этой странице:
 * в адрес, историю и профиль она не попадает.
 */
export function PaymentAuditBlock({
  expected,
  subject,
  reasons,
  paidInParts,
  closeShare = AUDIT_CLOSE_SHARE,
  closeNote = "Так бывает, если бухгалтерия иначе округлила средний заработок или учла день по-другому.",
}: PaymentAudit) {
  const [paid, setPaid] = useState<number | "">("");
  const inputId = useId();
  const check = paid !== "" && paid > 0 ? checkPayment(expected, paid, closeShare) : null;

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="mt-4 rounded-xl border border-border p-4 print:hidden"
    >
      <h3 id={`${inputId}-title`} className="text-sm font-semibold">
        Проверьте, не недоплатили ли вам
      </h3>
      <label htmlFor={inputId} className="mt-1 block text-xs text-muted">
        Сколько вам фактически пришло на руки - посмотрите в расчётном листке или в банке.
        {paidInParts ? ` ${paidInParts}` : ""}
      </label>
      <div className="relative mt-2 sm:max-w-xs">
        <NumberInput
          id={inputId}
          placeholder="Например, 28 000"
          value={paid}
          onValueChange={setPaid}
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 pr-12 text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent-soft"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">
          ₽
        </span>
      </div>

      {check && (
        <div className="mt-3 rounded-lg bg-accent-soft px-4 py-3 text-sm" aria-live="polite">
          {check.status === "match" && (
            <p>
              <strong>Совпадает с расчётом.</strong> Разница {formatCurrency(Math.abs(check.diff))}{" "}
              - это округление НДФЛ и копеек.
            </p>
          )}
          {check.status === "close" && (
            <p>
              <strong>Почти совпадает:</strong> разница {formatCurrency(Math.abs(check.diff))},
              меньше {Math.round(closeShare * 100)}% суммы. {closeNote} Если хотите разобраться -
              попросите расчётный листок.
            </p>
          )}
          {check.status === "underpaid" && (
            <>
              <p>
                <strong>Вам могли недоплатить {formatCurrency(check.diff)}</strong> - по расчёту
                положено {formatCurrency(expected)}. Частые причины:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p className="mt-2">
                Попросите у работодателя расчётный листок - выдавать его обязаны (ст. 136 ТК РФ) - и
                письменное объяснение расчёта. Если ошибка подтвердится, недоплату вернут вместе с{" "}
                <Link href="/kompensaciya-za-zaderzhku-zarplaty" className="text-accent underline">
                  компенсацией за задержку
                </Link>
                .
              </p>
            </>
          )}
          {check.status === "overpaid" && (
            <p>
              <strong>
                Вам заплатили на {formatCurrency(Math.abs(check.diff))} больше расчёта.
              </strong>{" "}
              Скорее всего, бухгалтерия учла то, чего нет в введённых данных: премии, надбавки,
              районный коэффициент или более высокий доход. Проверьте, весь ли доход вы указали.
              Если {subject} всё же завысили по ошибке, удержать переплату из зарплаты без вашего
              согласия можно только при счётной ошибке (ст. 137 ТК РФ).
            </p>
          )}
        </div>
      )}
    </section>
  );
}
