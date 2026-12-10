/**
 * Величины, которые меняются с 1 января каждого года: МРОТ, предельные базы страховых взносов
 * СФР (из них - минимум и максимум среднего дневного заработка для больничных и декретных),
 * границы пособия по уходу за ребёнком, взнос самозанятого на пенсию, потолок пеней ЖКХ.
 *
 * Как это работает:
 * - значения хранятся по годам в таблицах ниже - заранее, как только их утвердили;
 * - год выбирается по текущей дате по московскому времени (getRatesYear), 1 января сайт сам
 *   переходит на новые значения;
 * - год определяет сервер при сборке/перегенерации страницы (см. revalidate в app/layout.tsx) и
 *   передаёт его в браузер через RatesProvider - так текст страницы и расчёт в калькуляторе
 *   всегда используют один и тот же год;
 * - если наступил год, для которого значений ещё нет, используются значения последнего
 *   известного года, а на страницах калькуляторов показывается предупреждение (isRatesYearKnown).
 *
 * Чтобы добавить новый год: дописать МРОТ, предельную базу и потолок пеней ЖКХ в таблицы ниже
 * и прибавить год в LAST_RATES_YEAR.
 */

export const FIRST_RATES_YEAR = 2026;
export const LAST_RATES_YEAR = 2027;

/** Федеральный МРОТ с 1 января года (закон № 82-ФЗ; на 2027 год - закон от 30.11.2026 № 357-ФЗ). */
const MROT_BY_YEAR: Record<number, number> = {
  2026: 27_093,
  2027: 28_935,
};

/**
 * Предельная величина базы для страховых взносов в СФР за год (на 2027 год - Постановление
 * Правительства РФ от 23.11.2026 № 1558). Для больничных и декретных года N берутся базы за два
 * предыдущих года: N-2 и N-1.
 */
const SFR_CONTRIBUTION_BASE_BY_YEAR: Record<number, number> = {
  2024: 2_225_000,
  2025: 2_759_000,
  2026: 2_979_000,
  2027: 3_311_000,
};

/**
 * Потолок ключевой ставки для пеней ЖКХ: min(ставка ЦБ, 9,5% - ставка на 27.02.2022). Действует
 * до 01.01.2027 по ПП РФ от 18.03.2025 № 329; с 2027 года потолка нет (null), пока правительство
 * не продлит льготу. Если продлят - вписать 0.095 для нужного года.
 */
const UTILITY_PENALTY_KEY_RATE_CAP_BY_YEAR: Record<number, number | null> = {
  2026: 0.095,
  2027: null,
};

/** Дней в расчётном периоде для больничных и декретных (2 года по 365 дней, ст. 14 255-ФЗ). */
const SDZ_PERIOD_DAYS = 730;
/** Пособие по уходу за ребёнком до 1,5 лет: 40% среднего заработка × 30,4 дня. */
const CHILD_CARE_RATE = 0.4;
const CHILD_CARE_AVERAGE_DAYS_PER_MONTH = 30.4;
/** Добровольный взнос самозанятого на пенсию: МРОТ × 22% × 12 месяцев (минимальный за год). */
const VOLUNTARY_PENSION_RATE = 0.22;

const roundToKopecks = (value: number) => Math.round(value * 100) / 100;

export type YearRates = {
  year: number;
  /** Два года, доходы за которые берутся для больничных и декретных этого года. */
  sdzIncomeYears: readonly [number, number];
  mrot: number;
  sfrBaseFirstYear: number;
  sfrBaseSecondYear: number;
  /** Минимальный средний дневной заработок: МРОТ × 24 / 730. */
  minSdz: number;
  /** Максимальный средний дневной заработок: сумма предельных баз за 2 года / 730. */
  maxSdz: number;
  /**
   * Минимум пособия по уходу до 1,5 лет для работающих - 40% МРОТ. Для неработающих и отпусков,
   * начавшихся в прошлые годы, СФР применяет отдельный индексируемый минимум - здесь не считается.
   */
  minChildCareAllowance: number;
  /** Максимум пособия по уходу до 1,5 лет: максимальный СДЗ × 30,4 × 40%. */
  maxChildCareAllowance: number;
  voluntaryPensionAnnual: number;
  /**
   * Пенсионных баллов за год при минимальном добровольном взносе: страховая часть (16 из 22%)
   * делится на максимум страховой части (16% предельной базы этого года) и умножается на 10.
   */
  voluntaryPensionPoints: number;
  /** Потолок ставки для пеней ЖКХ или null, если потолка нет. */
  utilityPenaltyKeyRateCap: number | null;
};

function buildYearRates(year: number): YearRates {
  const mrot = MROT_BY_YEAR[year];
  const sfrBaseFirstYear = SFR_CONTRIBUTION_BASE_BY_YEAR[year - 2];
  const sfrBaseSecondYear = SFR_CONTRIBUTION_BASE_BY_YEAR[year - 1];
  const sfrBaseCurrentYear = SFR_CONTRIBUTION_BASE_BY_YEAR[year];
  if (
    mrot === undefined ||
    sfrBaseFirstYear === undefined ||
    sfrBaseSecondYear === undefined ||
    sfrBaseCurrentYear === undefined
  ) {
    throw new Error(`Нет значений МРОТ или предельной базы СФР для ${year} года`);
  }

  const maxSdz = roundToKopecks((sfrBaseFirstYear + sfrBaseSecondYear) / SDZ_PERIOD_DAYS);
  const voluntaryPensionAnnual = roundToKopecks(mrot * VOLUNTARY_PENSION_RATE * 12);
  const insurancePart = (voluntaryPensionAnnual * 16) / 22;
  const maxInsurancePart = sfrBaseCurrentYear * 0.16;

  return {
    year,
    sdzIncomeYears: [year - 2, year - 1],
    mrot,
    sfrBaseFirstYear,
    sfrBaseSecondYear,
    minSdz: roundToKopecks((mrot * 24) / SDZ_PERIOD_DAYS),
    maxSdz,
    minChildCareAllowance: roundToKopecks(mrot * CHILD_CARE_RATE),
    maxChildCareAllowance: roundToKopecks(
      maxSdz * CHILD_CARE_AVERAGE_DAYS_PER_MONTH * CHILD_CARE_RATE,
    ),
    voluntaryPensionAnnual,
    voluntaryPensionPoints: Math.round((insurancePart / maxInsurancePart) * 10 * 100) / 100,
    utilityPenaltyKeyRateCap: UTILITY_PENALTY_KEY_RATE_CAP_BY_YEAR[year] ?? null,
  };
}

const RATES_BY_YEAR: Record<number, YearRates> = {};
for (let year = FIRST_RATES_YEAR; year <= LAST_RATES_YEAR; year++) {
  RATES_BY_YEAR[year] = buildYearRates(year);
}

/** Календарный год по московскому времени - сервер может работать в UTC. */
export function getMoscowYear(date: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Moscow", year: "numeric" }).format(date),
  );
}

/**
 * Год, значения которого действуют на дату: текущий, но не позже последнего известного.
 * Переменная окружения RATES_YEAR (только на сервере) принудительно задаёт год - чтобы заранее
 * посмотреть, как сайт будет выглядеть после 1 января, например RATES_YEAR=2027 npm run dev.
 */
export function getRatesYear(date: Date = new Date()): number {
  const override = Number(process.env.RATES_YEAR);
  const year = Number.isInteger(override) && override > 0 ? override : getMoscowYear(date);
  return Math.min(Math.max(year, FIRST_RATES_YEAR), LAST_RATES_YEAR);
}

/** Есть ли в таблицах значения на текущий год (иначе калькуляторы считают по прошлому). */
export function isRatesYearKnown(date: Date = new Date()): boolean {
  return getMoscowYear(date) <= LAST_RATES_YEAR;
}

export function getRates(year: number = getRatesYear()): YearRates {
  return RATES_BY_YEAR[year] ?? RATES_BY_YEAR[LAST_RATES_YEAR];
}
