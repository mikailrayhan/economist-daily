import type { MacroData, MonthlyPoint, SemanticTone } from "./schema";

/**
 * Threshold constants based on Indonesian macroeconomic policy mandates.
 */
export const MACRO_THRESHOLDS = {
  INFLATION_MIN: 1.5,
  INFLATION_MAX: 3.5,
  PMI_EXPANSION: 50,
  IKK_OPTIMISM: 100,
  APBN_SAFE_MAX: 2.5,
  APBN_LEGAL_LIMIT: 3.0,
  NPL_SAFE_MAX: 3.0,
  NPL_OJK_LIMIT: 5.0,
} as const;

/**
 * Derived economic metrics calculated deterministically.
 */
export function calculateRealInterestRate(biRate: number, inflationYoY: number): number {
  return Number((biRate - inflationYoY).toFixed(2));
}

export function calculateSpreadBps(higherRatePct: number, lowerRatePct: number): number {
  return Math.round((higherRatePct - lowerRatePct) * 100);
}

export function calculateRateDeltaBps(currentPct: number, previousPct: number): number {
  return Math.round((currentPct - previousPct) * 100);
}

export interface EnrichedMonthlyPoint extends MonthlyPoint {
  realInterestRate: number;
  spreadBiFfrBps: number;
}

export function enrichMonthlyHistory(history: MonthlyPoint[]): EnrichedMonthlyPoint[] {
  return history.map((item) => ({
    ...item,
    realInterestRate: calculateRealInterestRate(item.biRate, item.inflationHeadlineYoY),
    spreadBiFfrBps: calculateSpreadBps(item.biRate, item.ffr),
  }));
}

/**
 * Indonesian number formatting helpers (always paired with tabular-nums in UI).
 */
export function formatIdNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatIdCurrency(value: number): string {
  return `Rp${formatIdNumber(value, 0)}`;
}

export function formatSignedPercent(value: number, decimals = 2): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatIdNumber(value, decimals)}%`;
}

export function formatSignedNumber(value: number, decimals = 2): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatIdNumber(value, decimals)}`;
}

export function formatPolicyRateChange(currentPct: number, previousPct: number): string {
  const bps = calculateRateDeltaBps(currentPct, previousPct);
  if (bps === 0) return "Tetap (0 bps)";
  if (bps > 0) return `Naik +${bps} bps`;
  return `Turun ${bps} bps`;
}

/**
 * Semantic economic tone evaluators (Anti-misleading color rules from PRD.md).
 */
export function evaluateInflationTone(inflationYoY: number): {
  tone: SemanticTone;
  statusLabel: string;
} {
  if (
    inflationYoY >= MACRO_THRESHOLDS.INFLATION_MIN &&
    inflationYoY <= MACRO_THRESHOLDS.INFLATION_MAX
  ) {
    return { tone: "safe", statusLabel: "Dalam Sasaran BI (1,5% sampai 3,5%)" };
  }
  if (
    (inflationYoY >= 1.0 && inflationYoY < MACRO_THRESHOLDS.INFLATION_MIN) ||
    (inflationYoY > MACRO_THRESHOLDS.INFLATION_MAX && inflationYoY <= 4.5)
  ) {
    return {
      tone: "warning",
      statusLabel: inflationYoY < MACRO_THRESHOLDS.INFLATION_MIN ? "Di Bawah Sasaran BI" : "Di Atas Sasaran BI",
    };
  }
  return {
    tone: "danger",
    statusLabel: inflationYoY < 0 ? "Deflasi (Risiko Daya Beli)" : "Melampaui Batas Waspada",
  };
}

export function evaluatePmiTone(pmi: number): {
  tone: SemanticTone;
  statusLabel: string;
} {
  if (pmi >= MACRO_THRESHOLDS.PMI_EXPANSION) {
    return { tone: "safe", statusLabel: "Ekspansi (>= 50)" };
  }
  return { tone: "danger", statusLabel: "Kontraksi (< 50)" };
}

export function evaluateIkkTone(ikk: number): {
  tone: SemanticTone;
  statusLabel: string;
} {
  if (ikk >= MACRO_THRESHOLDS.IKK_OPTIMISM) {
    return { tone: "safe", statusLabel: "Zona Optimis (>= 100)" };
  }
  return { tone: "danger", statusLabel: "Zona Pesimis (< 100)" };
}

export function evaluateApbnDeficitTone(deficitPctGdp: number): {
  tone: SemanticTone;
  statusLabel: string;
} {
  if (deficitPctGdp <= MACRO_THRESHOLDS.APBN_SAFE_MAX) {
    return { tone: "safe", statusLabel: "Aman (<= 2,5% PDB)" };
  }
  if (deficitPctGdp < MACRO_THRESHOLDS.APBN_LEGAL_LIMIT) {
    return { tone: "warning", statusLabel: "Waspada (Mendekati Batas UU 3%)" };
  }
  return { tone: "danger", statusLabel: "Melampaui Batas UU (>= 3,0% PDB)" };
}

export function evaluateNplTone(nplGross: number): {
  tone: SemanticTone;
  statusLabel: string;
} {
  if (nplGross < MACRO_THRESHOLDS.NPL_SAFE_MAX) {
    return { tone: "safe", statusLabel: "Sehat (< 3%)" };
  }
  if (nplGross < MACRO_THRESHOLDS.NPL_OJK_LIMIT) {
    return { tone: "warning", statusLabel: "Waspada (3% sampai 4,99%)" };
  }
  return { tone: "danger", statusLabel: "Risiko Tinggi (>= 5% Batas OJK)" };
}

/**
 * Explicit market pressure labels for USD/IDR and Yield SBN 10Y (never bare green/red arrows).
 */
export function evaluateUsdIdrDirection(current: number, previous: number): {
  tone: SemanticTone;
  directionLabel: string;
  deltaText: string;
} {
  const diff = current - previous;
  const pct = (diff / previous) * 100;
  if (Math.abs(diff) < 1) {
    return {
      tone: "neutral",
      directionLabel: "Rupiah Stabil",
      deltaText: "0 poin (0,00%)",
    };
  }
  if (diff > 0) {
    return {
      tone: "warning",
      directionLabel: "Rupiah Melemah",
      deltaText: `+Rp${formatIdNumber(diff, 0)} (${formatSignedPercent(pct, 2)})`,
    };
  }
  return {
    tone: "safe",
    directionLabel: "Rupiah Menguat",
    deltaText: `-Rp${formatIdNumber(Math.abs(diff), 0)} (${formatSignedPercent(pct, 2)})`,
  };
}

export function evaluateYieldDirection(current: number, previous: number): {
  tone: SemanticTone;
  directionLabel: string;
  deltaText: string;
} {
  const bps = calculateRateDeltaBps(current, previous);
  if (bps === 0) {
    return {
      tone: "neutral",
      directionLabel: "Yield Stabil",
      deltaText: "0 bps",
    };
  }
  if (bps > 0) {
    return {
      tone: "warning",
      directionLabel: "Yield Naik / Tekanan Pasar",
      deltaText: `+${bps} bps`,
    };
  }
  return {
    tone: "safe",
    directionLabel: "Yield Turun / Pasar Mereda",
    deltaText: `${bps} bps`,
  };
}

/**
 * Countdown helper anchored to data asOfDate so Release Radar is deterministic.
 */
export function getReleaseCountdown(releaseDateIso: string, anchorDateIso: string): {
  badge: string;
  daysDiff: number;
  isUrgent: boolean;
} {
  const target = new Date(`${releaseDateIso}T00:00:00Z`);
  const anchor = new Date(`${anchorDateIso}T00:00:00Z`);
  const diffMs = target.getTime() - anchor.getTime();
  const daysDiff = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (daysDiff === 0) {
    return { badge: "Hari Ini", daysDiff, isUrgent: true };
  }
  if (daysDiff === 1) {
    return { badge: "Besok (H-1)", daysDiff, isUrgent: true };
  }
  if (daysDiff > 1) {
    return { badge: `H-${daysDiff}`, daysDiff, isUrgent: daysDiff <= 3 };
  }
  return { badge: `H+${Math.abs(daysDiff)}`, daysDiff, isUrgent: false };
}

export function formatIndonesianShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Shared Tailwind badge & text class tokens for semantic tones.
 */
export function getToneClasses(tone: SemanticTone): {
  badge: string;
  text: string;
  dot: string;
  border: string;
} {
  switch (tone) {
    case "policy":
      return {
        badge: "bg-[#EFF4FF] text-[#1E3A8A] border-[#BFDBFE]",
        text: "text-[#1E3A8A]",
        dot: "bg-[#1E3A8A]",
        border: "border-[#BFDBFE]",
      };
    case "safe":
      return {
        badge: "bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]",
        text: "text-[#15803D]",
        dot: "bg-[#15803D]",
        border: "border-[#BBF7D0]",
      };
    case "warning":
      return {
        badge: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
        text: "text-[#B45309]",
        dot: "bg-[#B45309]",
        border: "border-[#FDE68A]",
      };
    case "danger":
      return {
        badge: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
        text: "text-[#B91C1C]",
        dot: "bg-[#B91C1C]",
        border: "border-[#FECACA]",
      };
    default:
      return {
        badge: "bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]",
        text: "text-[#374151]",
        dot: "bg-[#6B7280]",
        border: "border-[#E5E7EB]",
      };
  }
}

export function getDerivedSnapshot(data: MacroData) {
  const realInterestRate = calculateRealInterestRate(
    data.curatedIndicators.biRate.value,
    data.curatedIndicators.inflation.headlineYoY
  );
  const previousRealInterestRate = calculateRealInterestRate(
    data.curatedIndicators.biRate.previousValue,
    data.curatedIndicators.inflation.previousHeadlineYoY
  );
  const spreadBiFfrBps = calculateSpreadBps(
    data.curatedIndicators.biRate.value,
    data.curatedIndicators.ffr.value
  );
  const previousSpreadBiFfrBps = calculateSpreadBps(
    data.curatedIndicators.biRate.previousValue,
    data.curatedIndicators.ffr.previousValue
  );
  const spreadSbnUstBps = calculateSpreadBps(
    data.dailyPulse.sbn10y.value,
    data.dailyPulse.sbn10y.ust10yValue
  );
  const previousSpreadSbnUstBps = calculateSpreadBps(
    data.dailyPulse.sbn10y.previousValue,
    data.dailyPulse.sbn10y.ust10yPreviousValue
  );

  return {
    realInterestRate,
    previousRealInterestRate,
    spreadBiFfrBps,
    previousSpreadBiFfrBps,
    spreadSbnUstBps,
    previousSpreadSbnUstBps,
  };
}
