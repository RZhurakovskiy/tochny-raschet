import type { YearRates } from "@/lib/calculators/rates";

export type ClampedSdz = {
  rawSdz: number;
  sdz: number;
  cappedByMax: boolean;
  raisedToMin: boolean;
};

/**
 * Средний дневной заработок с учётом минимума (из МРОТ) и максимума (из предельных баз СФР) —
 * общее правило для больничных и пособия по беременности и родам (ст. 14 закона № 255-ФЗ).
 */
export function calculateClampedSdz(
  income2Years: number,
  rates: Pick<YearRates, "minSdz" | "maxSdz">,
): ClampedSdz {
  const rawSdz = income2Years / 730;
  let sdz = rawSdz;
  let cappedByMax = false;
  let raisedToMin = false;

  if (sdz > rates.maxSdz) {
    sdz = rates.maxSdz;
    cappedByMax = true;
  } else if (sdz < rates.minSdz) {
    sdz = rates.minSdz;
    raisedToMin = true;
  }

  return { rawSdz, sdz, cappedByMax, raisedToMin };
}
