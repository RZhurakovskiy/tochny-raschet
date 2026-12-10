import { NextResponse } from "next/server";
import { BugReportNotConfiguredError, sendBugReport } from "@/lib/bug-report";

const MIN_DESCRIPTION_LENGTH = 10;
const MAX_DESCRIPTION_LENGTH = 5_000;
const MAX_URL_LENGTH = 2_000;
const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Простое ограничение частоты по IP, чтобы форму нельзя было использовать для засыпания почты
 * письмами. Хранится в памяти процесса: на serverless-хостинге у каждого экземпляра своя копия,
 * так что это защита от случайного и простого автоматического спама, а не от целенаправленной атаки.
 */
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const recentRequests = new Map<string, number[]>();

/** Удаляет IP без свежих запросов, чтобы Map не рос всё время работы процесса. */
function pruneExpired(now: number) {
  for (const [ip, timestamps] of recentRequests) {
    if (timestamps.every((time) => now - time >= RATE_LIMIT_WINDOW_MS)) recentRequests.delete(ip);
  }
}

/**
 * IP посетителя. Берём последний адрес в x-forwarded-for: его дописывает наш обратный прокси
 * (Caddy) и подделать его нельзя. Первые значения присылает сам клиент - по ним бот обходил бы
 * лимит, подставляя каждый раз новый «IP».
 */
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const last = forwarded?.split(",").at(-1)?.trim();
  return last || request.headers.get("x-real-ip") || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (recentRequests.size > 1000) pruneExpired(now);
  const timestamps = (recentRequests.get(ip) ?? []).filter(
    (time) => now - time < RATE_LIMIT_WINDOW_MS,
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    recentRequests.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  recentRequests.set(ip, timestamps);
  return false;
}

function badRequest(error = "Некорректный запрос") {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }

  const { description, pageUrl, contactEmail, website } = (body ?? {}) as Record<string, unknown>;

  // Скрытое поле-ловушка: человек его не видит и не заполняет, а простые боты заполняют всё подряд.
  // Отвечаем успехом, чтобы бот не понял, что его отсеяли.
  if (typeof website === "string" && website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  if (typeof description !== "string" || description.trim().length < MIN_DESCRIPTION_LENGTH) {
    return badRequest(`Опишите проблему подробнее (не менее ${MIN_DESCRIPTION_LENGTH} символов)`);
  }
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return badRequest(`Слишком длинное описание - не более ${MAX_DESCRIPTION_LENGTH} символов`);
  }
  if (typeof pageUrl !== "string" || pageUrl.trim() === "" || pageUrl.length > MAX_URL_LENGTH) {
    return badRequest();
  }
  if (contactEmail !== undefined && typeof contactEmail !== "string") {
    return badRequest();
  }
  const email = contactEmail?.trim() || undefined;
  if (email && (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))) {
    return badRequest("Проверьте адрес почты - похоже, в нём опечатка");
  }

  if (isRateLimited(clientIp(request))) {
    return NextResponse.json(
      { error: "Слишком много сообщений подряд - попробуйте через несколько минут" },
      { status: 429 },
    );
  }

  try {
    await sendBugReport({
      description: description.trim(),
      pageUrl: pageUrl.trim(),
      contactEmail: email,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Не удалось отправить багрепорт:", error);
    if (error instanceof BugReportNotConfiguredError) {
      return NextResponse.json(
        { error: "Форма обратной связи временно не работает - попробуйте позже" },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Не удалось отправить - попробуйте позже" }, { status: 500 });
  }
}
