"use client";

import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";

/**
 * Поле для сумм и чисел. Вместо <input type="number">:
 * - разряды разделяются пробелами по мере ввода: «6 000 000» не спутать с «600 000»;
 * - дробную часть можно писать и через запятую, и через точку;
 * - колесо мыши и стрелки не меняют значение незаметно при прокрутке страницы;
 * - вставка «150 000 ₽» из буфера понимается как 150000.
 */

const GROUP_SEPARATOR = " ";

/** Оставляет цифры и одну десятичную запятую; точку считает запятой. */
function normalize(text: string, allowDecimal: boolean): string {
  let result = "";
  let hasSeparator = false;
  for (const char of text) {
    if (char >= "0" && char <= "9") result += char;
    else if (allowDecimal && (char === "," || char === ".") && !hasSeparator) {
      hasSeparator = true;
      result += ",";
    }
  }
  // Ведущие нули убираем («007» -> «7»), но «0,5» оставляем.
  return result.replace(/^0+(?=\d)/, "");
}

function group(normalized: string): string {
  const [integer, fraction] = normalized.split(",");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP_SEPARATOR);
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}

function toNumber(normalized: string): number | "" {
  if (normalized === "" || normalized === ",") return "";
  const parsed = Number(normalized.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : "";
}

function fromNumber(value: number | ""): string {
  if (value === "") return "";
  return group(String(value).replace(".", ","));
}

/** Сколько значащих символов (цифр и запятых) стоит левее позиции курсора. */
function significantBefore(text: string, position: number): number {
  let count = 0;
  for (let i = 0; i < position && i < text.length; i++) {
    if (/[\d,.]/.test(text[i])) count++;
  }
  return count;
}

function positionAfterSignificant(text: string, count: number): number {
  if (count === 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (/[\d,]/.test(text[i])) seen++;
    if (seen === count) return i + 1;
  }
  return text.length;
}

type NumberInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange" | "inputMode" | "min" | "max" | "step"
> & {
  value: number | "";
  onValueChange: (value: number | "") => void;
  /** Разрешить дробную часть. Для сумм в рублях и процентов - да, для дней и детей - нет. */
  allowDecimal?: boolean;
};

export function NumberInput({
  value,
  onValueChange,
  allowDecimal = true,
  ...rest
}: NumberInputProps) {
  const [text, setText] = useState(() => fromNumber(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);

  // Значение поменяли снаружи (профиль, ссылка, «Очистить») - показываем его.
  // Если же число не изменилось, оставляем текст как есть: так не теряется «12,» во время ввода.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (toNumber(normalize(text, allowDecimal)) !== value) setText(fromNumber(value));
  }

  useLayoutEffect(() => {
    if (caretRef.current === null || !inputRef.current) return;
    inputRef.current.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  });

  return (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      autoComplete="off"
      value={text}
      onChange={(event) => {
        const raw = event.target.value;
        const normalized = normalize(raw, allowDecimal);
        const next = group(normalized);
        caretRef.current = positionAfterSignificant(
          next,
          significantBefore(raw, event.target.selectionStart ?? raw.length),
        );
        setText(next);
        setLastValue(toNumber(normalized));
        onValueChange(toNumber(normalized));
      }}
    />
  );
}
