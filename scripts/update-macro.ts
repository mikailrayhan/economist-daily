import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import {
  historyMonthlySchema,
  macroDataSchema,
  monthlyCuratedSchema,
  morningBriefSchema,
  officialScheduleSchema,
  type MacroData,
  type MonthlyCurated,
  type MonthlyPoint,
  type MorningBrief,
  type ReleaseEvent,
  type VerificationStatus,
} from "../src/lib/schema";
import {
  calculateRateDeltaBps,
  calculateRealInterestRate,
  calculateSpreadBps,
  formatIdCurrency,
  formatIdNumber,
  formatPolicyRateChange,
} from "../src/lib/economics";

// 1. Explicitly load .env.local if present (without failing on GitHub Actions)
const ROOT_DIR = process.cwd();
const ENV_LOCAL_PATH = path.join(ROOT_DIR, ".env.local");
if (fs.existsSync(ENV_LOCAL_PATH)) {
  dotenv.config({ path: ENV_LOCAL_PATH });
}

const LATEST_MACRO_PATH = path.join(ROOT_DIR, "public", "data", "latest-macro.json");
const CURATED_PATH = path.join(ROOT_DIR, "src", "data", "monthly-curated.json");
const HISTORY_PATH = path.join(ROOT_DIR, "src", "data", "history-monthly.json");
const SCHEDULE_PATH = path.join(ROOT_DIR, "src", "data", "official-schedule.json");

const FETCH_TIMEOUT_MS = 15_000;
const WIB_TIMEZONE = "Asia/Jakarta";

const CREDIBLE_DOMAINS = [
  "bi.go.id",
  "bps.go.id",
  "kemenkeu.go.id",
  "ojk.go.id",
  "tradingeconomics.com",
  "reuters.com",
  "cnbcindonesia.com",
  "kontan.co.id",
  "bisnis.com",
  "antaranews.com",
];

const ID_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const ID_MONTHS_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

interface TavilyResultItem {
  title: string;
  url: string;
  content: string;
  score?: number;
}

interface SeriesResult {
  value: number;
  previousValue: number;
  latestDateIso: string;
  sparkline30d: Array<{ date: string; value: number }>;
  monthlyByIso: Map<string, number>;
}

interface GateAuditNote {
  indicator: string;
  outcome: "UPDATED" | "KEPT_VERIFIED" | "FALLBACK";
  reason: string;
}

const extractedFieldSchema = z.object({
  value: z.number().finite().nullable(),
  previousValue: z.number().finite().nullable().optional(),
  secondaryValue: z.number().finite().nullable().optional(),
  tertiaryValue: z.number().finite().nullable().optional(),
  periodLabel: z.string().nullable().optional(),
  periodYYYYMM: z.string().nullable().optional(),
  sourceName: z.string().nullable().optional(),
  sourceUrl: z.string().nullable().optional(),
  evidenceQuote: z.string().nullable().optional(),
  confidence: z.enum(["high", "medium", "low"]).optional(),
});

type ExtractedField = z.infer<typeof extractedFieldSchema>;

/**
 * Computes current date/time locked strictly to Asia/Jakarta (WIB).
 */
function getWibNow() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: WIB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const yearStr = get("year");
  const monthStr = get("month");
  const dayStr = get("day");
  const hour = get("hour");
  const minute = get("minute");
  const second = get("second");

  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const monthIdx = Math.max(0, Math.min(11, monthNum - 1));
  const prevMonthIdx = (monthIdx + 11) % 12;
  const prevMonthYear = monthIdx === 0 ? year - 1 : year;
  const dayNum = Number(dayStr);

  return {
    year,
    monthNum,
    asOfDate: `${yearStr}-${monthStr}-${dayStr}`,
    asOfTimestamp: `${yearStr}-${monthStr}-${dayStr}T${hour}:${minute}:${second}+07:00`,
    displayDate: `${dayNum} ${ID_MONTHS_LONG[monthIdx]} ${yearStr}`,
    displayShortDate: `${dayNum} ${ID_MONTHS_SHORT[monthIdx]} ${yearStr}`,
    displayTime: `${hour}:${minute} WIB`,
    isoMonth: `${yearStr}-${monthStr}`,
    monthNameLong: ID_MONTHS_LONG[monthIdx],
    prevMonthNameLong: ID_MONTHS_LONG[prevMonthIdx],
    prevMonthYear,
    shortMonthLabel: `${ID_MONTHS_SHORT[monthIdx]} ${yearStr.slice(2)}`,
  };
}

function formatShortSparkDate(isoDate: string): string {
  const [, monthStr, dayStr] = isoDate.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${dayStr} ${ID_MONTHS_SHORT[monthIdx]}`;
}

function formatIdShortDateFromIso(isoDate: string): string {
  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${Number(dayStr)} ${ID_MONTHS_SHORT[monthIdx]} ${yearStr}`;
}

function isoMonthToShortLabel(isoMonth: string): string {
  const [yearStr, monthStr] = isoMonth.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${ID_MONTHS_SHORT[monthIdx]} ${yearStr.slice(2)}`;
}

function shiftIsoDateDays(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function daysBetweenIsoDates(isoA: string, isoB: string): number {
  const a = new Date(`${isoA}T00:00:00Z`).getTime();
  const b = new Date(`${isoB}T00:00:00Z`).getTime();
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

function shortenUrl(url?: string): string {
  if (!url) return "-";
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const cleanPath = parsed.pathname.replace(/\/$/, "");
    if (!cleanPath || cleanPath === "/") return host;
    const clipped = cleanPath.length > 26 ? `${cleanPath.slice(0, 23)}...` : cleanPath;
    return `${host}${clipped}`;
  } catch {
    return url.slice(0, 36);
  }
}

/**
 * Removes any em-dash (\u2014) or en-dash (\u2013) from Indonesian strings.
 */
function sanitizeIndonesianText(text: string): string {
  return text
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s*\u2013\s*/g, " sampai ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function sanitizeMorningBrief(brief: MorningBrief): MorningBrief {
  return {
    headline: sanitizeIndonesianText(brief.headline),
    statuses: {
      monetaryStance: {
        ...brief.statuses.monetaryStance,
        label: sanitizeIndonesianText(brief.statuses.monetaryStance.label),
        value: sanitizeIndonesianText(brief.statuses.monetaryStance.value),
      },
      externalPressure: {
        ...brief.statuses.externalPressure,
        label: sanitizeIndonesianText(brief.statuses.externalPressure.label),
        value: sanitizeIndonesianText(brief.statuses.externalPressure.value),
      },
      inflationZone: {
        ...brief.statuses.inflationZone,
        label: sanitizeIndonesianText(brief.statuses.inflationZone.label),
        value: sanitizeIndonesianText(brief.statuses.inflationZone.value),
      },
    },
    summary: sanitizeIndonesianText(brief.summary),
    sources: brief.sources.map((s) => ({
      name: sanitizeIndonesianText(s.name),
      url: s.url,
    })),
  };
}

/**
 * Extracts all numeric values from text while normalizing Indonesian decimal commas ("6,25"),
 * English decimal dots ("6.25"), and thousands separators ("4.420" or "16,185").
 */
function extractNormalizedNumbers(text: string): number[] {
  const results: number[] = [];
  const matches = text.match(/-?\d+(?:[.,]\d+)*/g) ?? [];

  for (const token of matches) {
    const hasComma = token.includes(",");
    const hasDot = token.includes(".");

    if (hasComma && hasDot) {
      // Determine decimal separator by whichever appears last
      const lastComma = token.lastIndexOf(",");
      const lastDot = token.lastIndexOf(".");
      const normalized =
        lastComma > lastDot
          ? token.replace(/\./g, "").replace(",", ".")
          : token.replace(/,/g, "");
      const num = Number(normalized);
      if (Number.isFinite(num)) results.push(num);
    } else if (hasComma) {
      const parts = token.split(",");
      if (parts.length === 2 && parts[1].length <= 2) {
        // Indonesian decimal comma: e.g. 6,25 or 151,8
        const num = Number(token.replace(",", "."));
        if (Number.isFinite(num)) results.push(num);
      } else {
        // Could be English thousands (e.g. 4,420) or 3-digit decimal; push both interpretations safely
        const asThousands = Number(token.replace(/,/g, ""));
        const asDecimal = Number(token.replace(",", "."));
        if (Number.isFinite(asThousands)) results.push(asThousands);
        if (Number.isFinite(asDecimal)) results.push(asDecimal);
      }
    } else if (hasDot) {
      const parts = token.split(".");
      if (parts.length === 2 && parts[1].length <= 2) {
        // Standard decimal dot: e.g. 6.25 or 5.5
        const num = Number(token);
        if (Number.isFinite(num)) results.push(num);
      } else {
        // Could be Indonesian thousands (e.g. 4.420) or 3-digit decimal (e.g. 3.125)
        const asDecimal = Number(token);
        const asThousands = Number(token.replace(/\./g, ""));
        if (Number.isFinite(asDecimal)) results.push(asDecimal);
        if (Number.isFinite(asThousands)) results.push(asThousands);
      }
    } else {
      const num = Number(token);
      if (Number.isFinite(num)) results.push(num);
    }
  }

  return results;
}

/**
 * Verifies that an extracted numeric value appears (after decimal normalization)
 * in BOTH the evidenceQuote and the raw Tavily snippet corpus.
 */
function verifyEvidenceContainsNumber(
  extractedValue: number,
  evidenceQuote: string | null | undefined,
  rawCorpus: string,
  options?: { allowBillionToMillion?: boolean }
): { ok: boolean; reason?: string } {
  if (!evidenceQuote || evidenceQuote.trim().length < 6) {
    return { ok: false, reason: "evidenceQuote kosong atau terlalu pendek" };
  }

  const targets = [extractedValue, Math.abs(extractedValue)];
  const quoteNums = extractNormalizedNumbers(evidenceQuote);
  const corpusNums = extractNormalizedNumbers(rawCorpus);

  const matchesList = (nums: number[]): boolean =>
    nums.some((candidate) => {
      for (const target of targets) {
        if (Math.abs(candidate - target) <= 0.015) return true;
        if (options?.allowBillionToMillion && target !== 0) {
          const asMillion = Math.abs(target) * 1000;
          if (Math.abs(Math.abs(candidate) - asMillion) <= Math.max(15, asMillion * 0.008)) {
            return true;
          }
        }
      }
      return false;
    });

  if (!matchesList(quoteNums)) {
    return {
      ok: false,
      reason: `angka ${extractedValue} tidak ditemukan dalam evidenceQuote setelah normalisasi`,
    };
  }
  if (!matchesList(corpusNums)) {
    return {
      ok: false,
      reason: `angka ${extractedValue} tidak ditemukan dalam potongan mentah Tavily`,
    };
  }
  return { ok: true };
}

function periodToSortableNumber(periodYYYYMM?: string | null): number | null {
  if (!periodYYYYMM) return null;
  const monthMatch = periodYYYYMM.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (monthMatch) {
    return Number(monthMatch[1]) * 100 + Number(monthMatch[2]);
  }
  const quarterMatch = periodYYYYMM.match(/^(\d{4})-Q([1-4])$/);
  if (quarterMatch) {
    return Number(quarterMatch[1]) * 100 + Number(quarterMatch[2]) * 3;
  }
  return null;
}

function isValidPeriodFormat(periodYYYYMM?: string | null): periodYYYYMM is string {
  return Boolean(periodYYYYMM && /^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/.test(periodYYYYMM));
}

function isChronologicallyAllowed(
  incomingPeriod: string | null | undefined,
  existingPeriod: string | undefined,
  existingStatus: VerificationStatus | undefined
): { ok: boolean; reason?: string } {
  if (!isValidPeriodFormat(incomingPeriod)) {
    return { ok: false, reason: `format periodYYYYMM tidak valid (${incomingPeriod ?? "kosong"})` };
  }
  // Always allow replacing SIMULATION seed data with verified actuals
  if (existingStatus !== "AUTO-GROUNDED") {
    return { ok: true };
  }
  const incScore = periodToSortableNumber(incomingPeriod);
  const extScore = periodToSortableNumber(existingPeriod);
  if (incScore === null) {
    return { ok: false, reason: "periodYYYYMM tidak bisa diparsing" };
  }
  if (extScore !== null && incScore < extScore) {
    return {
      ok: false,
      reason: `anti-regresi kronologis (${incomingPeriod} lebih lama dari ${existingPeriod})`,
    };
  }
  return { ok: true };
}

function isValidHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText} (${url.split("?")[0]})`);
  }
  return (await response.json()) as T;
}

/**
 * Native Tavily Search API client (search_depth: "basic", max_results: 6, timeout 15s).
 */
async function searchTavily(
  apiKey: string,
  query: string,
  options?: { restrictDomains?: boolean }
): Promise<TavilyResultItem[]> {
  const runRequest = async (includeDomains?: string[]) => {
    const body: Record<string, unknown> = {
      api_key: apiKey,
      query,
      search_depth: "basic",
      max_results: 6,
      include_answer: false,
      include_raw_content: false,
    };
    if (includeDomains && includeDomains.length > 0) {
      body.include_domains = includeDomains;
    }

    const res = await fetchJsonWithTimeout<{ results?: TavilyResultItem[] }>(
      "https://api.tavily.com/search",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    return (res.results ?? []).filter((r) => r.content && r.url);
  };

  if (options?.restrictDomains !== false) {
    const restricted = await runRequest(CREDIBLE_DOMAINS);
    if (restricted.length >= 2) {
      return restricted;
    }
    // Fallback to open web search if domain restriction yielded < 2 results
    const broader = await runRequest();
    const seen = new Set(restricted.map((r) => r.url));
    return [...restricted, ...broader.filter((r) => !seen.has(r.url))].slice(0, 6);
  }

  return runRequest();
}

function formatTavilyResultsForPrompt(label: string, items: TavilyResultItem[]): string {
  if (items.length === 0) return `=== ${label}: (tidak ada hasil) ===`;
  const lines = items.map(
    (item, idx) =>
      `[${idx + 1}] Judul: ${item.title}\nURL: ${item.url}\nKutipan: ${item.content.replace(/\s+/g, " ").trim()}`
  );
  return `=== ${label} ===\n${lines.join("\n\n")}`;
}

function buildRawCorpus(items: TavilyResultItem[]): string {
  return items.map((r) => `${r.title} ${r.content}`).join(" \n ");
}

/**
 * (a) Frankfurter API: USD/IDR latest + 30d sparkline + full 12m history
 */
async function fetchFrankfurterUsdIdr(endDateIso: string): Promise<SeriesResult> {
  const startDateIso = shiftIsoDateDays(endDateIso, -400);
  const endpoints = [
    `https://api.frankfurter.dev/v1/${startDateIso}..${endDateIso}?base=USD&symbols=IDR`,
    `https://api.frankfurter.app/${startDateIso}..${endDateIso}?from=USD&to=IDR`,
  ];

  let payload: { rates?: Record<string, { IDR?: number }> } | null = null;
  let lastError: unknown = null;

  for (const url of endpoints) {
    try {
      payload = await fetchJsonWithTimeout<{ rates?: Record<string, { IDR?: number }> }>(url);
      if (payload?.rates && Object.keys(payload.rates).length >= 10) break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!payload?.rates) {
    throw new Error(`Frankfurter API gagal: ${String(lastError)}`);
  }

  const validPoints = Object.entries(payload.rates)
    .map(([date, obj]) => ({ date, value: Number(obj?.IDR) }))
    .filter((pt) => Number.isFinite(pt.value) && pt.value >= 10000 && pt.value <= 25000)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (validPoints.length < 10) {
    throw new Error(`Frankfurter USD/IDR titik valid terlalu sedikit (${validPoints.length})`);
  }

  const latest = validPoints[validPoints.length - 1];
  const prev = validPoints[validPoints.length - 2];

  const sparkline30d = validPoints.slice(-30).map((pt) => ({
    date: formatShortSparkDate(pt.date),
    value: Math.round(pt.value),
  }));

  const monthlyByIso = new Map<string, number>();
  for (const pt of validPoints) {
    monthlyByIso.set(pt.date.slice(0, 7), Math.round(pt.value));
  }

  return {
    value: Math.round(latest.value),
    previousValue: Math.round(prev.value),
    latestDateIso: latest.date,
    sparkline30d,
    monthlyByIso,
  };
}

/**
 * (b) FRED API helper with strict filtering of holiday "." and NaN entries.
 */
async function fetchFredSeries(
  seriesId: string,
  apiKey: string,
  options?: { compareAgainstDaysBack?: number }
): Promise<SeriesResult> {
  const url =
    `https://api.stlouisfed.org/fred/series/observations` +
    `?series_id=${encodeURIComponent(seriesId)}` +
    `&api_key=${encodeURIComponent(apiKey)}` +
    `&file_type=json&sort_order=desc&limit=480`;

  const data = await fetchJsonWithTimeout<{
    observations?: Array<{ date: string; value: string }>;
  }>(url);

  const validPoints = (data.observations ?? [])
    .filter((obs) => obs.value !== "." && obs.value.trim() !== "")
    .map((obs) => ({ date: obs.date, value: Number(obs.value) }))
    .filter((pt) => Number.isFinite(pt.value))
    .reverse();

  if (validPoints.length < 10) {
    throw new Error(`FRED ${seriesId} hanya memiliki ${validPoints.length} titik valid`);
  }

  const latest = validPoints[validPoints.length - 1];
  let prev = validPoints[validPoints.length - 2];

  if (options?.compareAgainstDaysBack) {
    const cutoffIso = shiftIsoDateDays(latest.date, -options.compareAgainstDaysBack);
    const olderPoint = [...validPoints].reverse().find((pt) => pt.date <= cutoffIso);
    if (olderPoint) prev = olderPoint;
  }

  const sparkline30d = validPoints.slice(-30).map((pt) => ({
    date: formatShortSparkDate(pt.date),
    value: Number(pt.value.toFixed(2)),
  }));

  const monthlyByIso = new Map<string, number>();
  for (const pt of validPoints) {
    monthlyByIso.set(pt.date.slice(0, 7), Number(pt.value.toFixed(2)));
  }

  return {
    value: Number(latest.value.toFixed(2)),
    previousValue: Number(prev.value.toFixed(2)),
    latestDateIso: latest.date,
    sparkline30d,
    monthlyByIso,
  };
}

/**
 * (c) Yahoo Finance public chart JSON with strict try-catch & self-contained series.
 */
async function fetchYahooChartSeries(
  symbol: string,
  minVal: number,
  maxVal: number,
  decimals: number
): Promise<SeriesResult> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=2mo&interval=1d`;
  const data = await fetchJsonWithTimeout<{
    chart?: {
      result?: Array<{
        timestamp?: number[];
        indicators?: {
          quote?: Array<{ close?: Array<number | null> }>;
        };
      }>;
    };
  }>(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; EconomistDailyBot/1.0)" },
  });

  const result = data.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];

  const byDate = new Map<string, number>();
  for (let i = 0; i < Math.min(timestamps.length, closes.length); i += 1) {
    const rawVal = closes[i];
    if (typeof rawVal !== "number" || !Number.isFinite(rawVal)) continue;
    if (rawVal < minVal || rawVal > maxVal) continue;
    const isoDate = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
    byDate.set(isoDate, Number(rawVal.toFixed(decimals)));
  }

  const deduped = Array.from(byDate.entries())
    .map(([date, value]) => ({ date, value }))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (deduped.length < 10) {
    throw new Error(`Market feed ${symbol} hanya memiliki ${deduped.length} titik valid`);
  }

  const latest = deduped[deduped.length - 1];
  const prev = deduped[deduped.length - 2];
  const monthlyByIso = new Map<string, number>();
  for (const pt of deduped) {
    monthlyByIso.set(pt.date.slice(0, 7), pt.value);
  }

  return {
    value: latest.value,
    previousValue: prev.value,
    latestDateIso: latest.date,
    sparkline30d: deduped.slice(-30).map((pt) => ({
      date: formatShortSparkDate(pt.date),
      value: pt.value,
    })),
    monthlyByIso,
  };
}

/**
 * Calls Gemini structured JSON generation with automatic model fallback
 * (gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-4-hydrogen).
 */
async function callGeminiStructuredJson(
  ai: GoogleGenAI,
  prompt: string,
  responseSchema: Record<string, unknown>,
  taskLabel: string
): Promise<{ parsed: unknown; modelUsed: string }> {
  const models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-4-hydrogen"];
  let lastError: unknown = null;

  for (const modelName of models) {
    try {
      const resp = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema,
        },
      });
      const text = (resp.text ?? "").trim();
      if (!text.startsWith("{")) {
        throw new Error("Output bukan objek JSON valid.");
      }
      return { parsed: JSON.parse(text), modelUsed: modelName };
    } catch (err) {
      lastError = err;
      const e = err as { status?: number; code?: number; message?: string };
      console.warn(
        `  [Gemini ${taskLabel}] Gagal pada ${modelName}: ${e?.status ?? e?.code ?? ""} ${e?.message ?? String(err)}`
      );
    }
  }

  throw new Error(`Seluruh model Gemini gagal untuk ${taskLabel}: ${String(lastError)}`);
}

const singleExtractionSchemaProps = {
  type: Type.OBJECT,
  properties: {
    value: { type: Type.NUMBER, nullable: true },
    previousValue: { type: Type.NUMBER, nullable: true },
    secondaryValue: { type: Type.NUMBER, nullable: true },
    tertiaryValue: { type: Type.NUMBER, nullable: true },
    periodLabel: { type: Type.STRING, nullable: true },
    periodYYYYMM: { type: Type.STRING, nullable: true },
    sourceName: { type: Type.STRING, nullable: true },
    sourceUrl: { type: Type.STRING, nullable: true },
    evidenceQuote: { type: Type.STRING, nullable: true },
    confidence: { type: Type.STRING },
  },
  required: ["value", "confidence"],
};

/**
 * Evaluates Smart Frequency Gating for the 8 focused monthly/quarterly Tavily queries.
 */
function shouldRunMonthlySync(
  forceAll: boolean,
  curated: MonthlyCurated,
  schedule: ReleaseEvent[],
  asOfDate: string
): { run: boolean; reason: string } {
  if (forceAll) {
    return { run: true, reason: "argumen CLI --force-all aktif" };
  }

  const statuses = [
    curated.pdbYoY.verificationStatus,
    curated.pmi.verificationStatus,
    curated.ikk.verificationStatus,
    curated.iprYoY.verificationStatus,
    curated.biRate.verificationStatus,
    curated.inflation.verificationStatus,
    curated.creditGrowthYoY.verificationStatus,
    curated.nplGross.verificationStatus,
    curated.fxReserves.verificationStatus,
    curated.tradeBalance.verificationStatus,
    curated.apbnDeficitPctGdp.verificationStatus,
  ];
  if (statuses.some((s) => s !== "AUTO-GROUNDED")) {
    return { run: true, reason: "masih ada indikator berstatus SIMULATION" };
  }

  if (!curated.lastMonthlySync) {
    return { run: true, reason: "belum pernah menjalankan sinkronisasi bulanan otomatis" };
  }

  const daysSince = daysBetweenIsoDates(asOfDate, curated.lastMonthlySync);
  if (daysSince >= 3) {
    return { run: true, reason: `sudah ${daysSince} hari sejak lastMonthlySync (>= 3 hari)` };
  }

  const nearRelease = schedule.find(
    (ev) => Math.abs(daysBetweenIsoDates(ev.releaseDate, asOfDate)) <= 2
  );
  if (nearRelease) {
    return {
      run: true,
      reason: `berdekatan dengan jadwal rilis ${nearRelease.title} (${nearRelease.releaseDate})`,
    };
  }

  return {
    run: false,
    reason: `hemat kuota (lastMonthlySync ${curated.lastMonthlySync}, ${daysSince} hari lalu)`,
  };
}

/**
 * Builds the 4 upcoming events for Release Radar synced dynamically with verified cache & FRED FFR.
 */
function buildUpcomingReleaseRadar(
  schedule: ReleaseEvent[],
  asOfDate: string,
  curated: MonthlyCurated,
  ffrValue: number
): ReleaseEvent[] {
  const syncPreviousActual = (ev: ReleaseEvent): ReleaseEvent => {
    const titleLower = ev.title.toLowerCase();
    if (titleLower.includes("inflasi ihk")) {
      return { ...ev, previousActual: `${formatIdNumber(curated.inflation.headlineYoY, 2)}% YoY` };
    }
    if (titleLower.includes("cadangan devisa")) {
      return { ...ev, previousActual: `USD ${formatIdNumber(curated.fxReserves.valueUsdB, 1)} M` };
    }
    if (titleLower.includes("neraca perdagangan")) {
      return {
        ...ev,
        previousActual: `${curated.tradeBalance.valueUsdB >= 0 ? "Surplus" : "Defisit"} USD ${formatIdNumber(Math.abs(curated.tradeBalance.valueUsdB), 2)} M`,
      };
    }
    if (titleLower.includes("rdg")) {
      return { ...ev, previousActual: `${formatIdNumber(curated.biRate.value, 2)}%` };
    }
    if (titleLower.includes("fomc")) {
      return { ...ev, previousActual: `${formatIdNumber(ffrValue, 2)}%` };
    }
    if (titleLower.includes("pdb")) {
      return {
        ...ev,
        previousActual: `${formatIdNumber(curated.pdbYoY.value, 2)}% YoY (${curated.pdbYoY.period})`,
      };
    }
    return ev;
  };

  const upcoming = schedule
    .filter((ev) => ev.releaseDate >= asOfDate)
    .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))
    .map(syncPreviousActual);

  if (upcoming.length >= 4) return upcoming.slice(0, 4);

  // Automatic routine schedule fallback beyond static JSON horizon
  const generated: ReleaseEvent[] = [...upcoming];
  const [yStr, mStr] = asOfDate.split("-");
  const year = Number(yStr);
  const month = Number(mStr);

  for (let offset = 0; offset < 4 && generated.length < 4; offset += 1) {
    const nextMonth = month + offset;
    const targetYear = year + Math.floor((nextMonth - 1) / 12);
    const targetMonth = ((nextMonth - 1) % 12) + 1;
    const mm = String(targetMonth).padStart(2, "0");
    const monthName = ID_MONTHS_LONG[targetMonth - 1];

    const candidates: ReleaseEvent[] = [
      {
        id: `auto-inflasi-${targetYear}-${mm}`,
        title: `Inflasi IHK (${monthName} ${targetYear})`,
        institution: "BPS",
        releaseDate: `${targetYear}-${mm}-02`,
        pillar: "moneter",
        previousActual: `${formatIdNumber(curated.inflation.headlineYoY, 2)}% YoY`,
        consensus: "Dalam Sasaran BI",
        importance: "Tinggi",
      },
      {
        id: `auto-cadev-${targetYear}-${mm}`,
        title: `Cadangan Devisa (${monthName} ${targetYear})`,
        institution: "Bank Indonesia",
        releaseDate: `${targetYear}-${mm}-07`,
        pillar: "eksternal",
        previousActual: `USD ${formatIdNumber(curated.fxReserves.valueUsdB, 1)} M`,
        consensus: "Di Atas 6 Bulan Impor",
        importance: "Menengah",
      },
      {
        id: `auto-neraca-${targetYear}-${mm}`,
        title: `Neraca Perdagangan (${monthName} ${targetYear})`,
        institution: "BPS",
        releaseDate: `${targetYear}-${mm}-15`,
        pillar: "eksternal",
        previousActual: `${curated.tradeBalance.valueUsdB >= 0 ? "Surplus" : "Defisit"} USD ${formatIdNumber(Math.abs(curated.tradeBalance.valueUsdB), 2)} M`,
        consensus: "Surplus Berlanjut",
        importance: "Tinggi",
      },
      {
        id: `auto-rdg-${targetYear}-${mm}`,
        title: `Rapat Dewan Gubernur (RDG) BI ${monthName}`,
        institution: "Bank Indonesia",
        releaseDate: `${targetYear}-${mm}-19`,
        pillar: "moneter",
        previousActual: `${formatIdNumber(curated.biRate.value, 2)}%`,
        consensus: "Pro-Stabilitas",
        importance: "Tinggi",
      },
    ];

    for (const c of candidates) {
      if (c.releaseDate >= asOfDate && !generated.some((g) => g.id === c.id)) {
        generated.push(c);
      }
    }
  }

  return generated.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate)).slice(0, 4);
}

/**
 * Rolling 12-month auto-upsert for src/data/history-monthly.json:
 * - Updates matching isoMonth entries with verified monthly domestic figures & live USD/IDR + FFR
 * - Appends new isoMonth if a newer month (e.g. 2027-01) arrives and trims to latest 12 months
 */
function upsertRollingHistory12m(
  baseHistory: MonthlyPoint[],
  curated: MonthlyCurated,
  usdIdrMonthly: Map<string, number> | null,
  ffrMonthly: Map<string, number> | null,
  latestUsdIdr: number,
  latestFfr: number,
  currentIsoMonth: string
): { history: MonthlyPoint[]; usdIdrLiveMonths: number; ffrLiveMonths: number } {
  const byMonth = new Map<string, MonthlyPoint>();
  for (const pt of baseHistory) {
    byMonth.set(pt.isoMonth, { ...pt });
  }

  // Collect any newly verified YYYY-MM months (including current WIB month)
  const monthlyPeriods = [
    currentIsoMonth,
    curated.biRate.periodYYYYMM,
    curated.inflation.periodYYYYMM,
    curated.creditGrowthYoY.periodYYYYMM,
    curated.pmi.periodYYYYMM,
    curated.ikk.periodYYYYMM,
    curated.fxReserves.periodYYYYMM,
    curated.tradeBalance.periodYYYYMM,
    curated.apbnDeficitPctGdp.periodYYYYMM,
  ].filter((p): p is string => Boolean(p && /^\d{4}-(0[1-9]|1[0-2])$/.test(p)));

  const sortedExistingKeys = Array.from(byMonth.keys()).sort();
  const latestExisting = byMonth.get(sortedExistingKeys[sortedExistingKeys.length - 1]);

  for (const isoMonth of monthlyPeriods) {
    if (!byMonth.has(isoMonth) && latestExisting) {
      byMonth.set(isoMonth, {
        ...latestExisting,
        month: isoMonthToShortLabel(isoMonth),
        isoMonth,
      });
    }
  }

  const updateIfMonthMatches = (
    periodYYYYMM: string | undefined,
    applyFn: (pt: MonthlyPoint) => void
  ) => {
    if (!periodYYYYMM || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodYYYYMM)) return;
    const row = byMonth.get(periodYYYYMM);
    if (row) applyFn(row);
  };

  updateIfMonthMatches(curated.biRate.periodYYYYMM, (pt) => {
    pt.biRate = curated.biRate.value;
  });
  updateIfMonthMatches(curated.inflation.periodYYYYMM, (pt) => {
    pt.inflationHeadlineYoY = curated.inflation.headlineYoY;
    pt.inflationCoreYoY = curated.inflation.coreYoY;
    pt.inflationVolatileYoY = curated.inflation.volatileFoodYoY;
  });
  updateIfMonthMatches(curated.creditGrowthYoY.periodYYYYMM, (pt) => {
    pt.creditGrowthYoY = curated.creditGrowthYoY.value;
  });
  updateIfMonthMatches(curated.pmi.periodYYYYMM, (pt) => {
    pt.pmi = curated.pmi.value;
  });
  updateIfMonthMatches(curated.ikk.periodYYYYMM, (pt) => {
    pt.ikk = curated.ikk.value;
  });
  updateIfMonthMatches(curated.fxReserves.periodYYYYMM, (pt) => {
    pt.fxReservesUsdB = curated.fxReserves.valueUsdB;
  });
  updateIfMonthMatches(curated.tradeBalance.periodYYYYMM, (pt) => {
    pt.tradeBalanceUsdB = curated.tradeBalance.valueUsdB;
  });
  updateIfMonthMatches(curated.apbnDeficitPctGdp.periodYYYYMM, (pt) => {
    pt.apbnDeficitPctGdp = curated.apbnDeficitPctGdp.value;
  });

  // Sort chronologically and keep strictly the rolling 12 latest months
  const rolling12 = Array.from(byMonth.values())
    .sort((a, b) => a.isoMonth.localeCompare(b.isoMonth))
    .slice(-12);

  let usdIdrLiveMonths = 0;
  let ffrLiveMonths = 0;

  const synced = rolling12.map((pt, idx) => {
    const isLast = idx === rolling12.length - 1;
    const liveUsd = usdIdrMonthly?.get(pt.isoMonth);
    const liveFfr = ffrMonthly?.get(pt.isoMonth);
    if (typeof liveUsd === "number") usdIdrLiveMonths += 1;
    if (typeof liveFfr === "number") ffrLiveMonths += 1;

    return {
      ...pt,
      // Ensure latest month reflects current verified snapshot on charts cleanly
      biRate: isLast ? curated.biRate.value : pt.biRate,
      inflationHeadlineYoY: isLast ? curated.inflation.headlineYoY : pt.inflationHeadlineYoY,
      inflationCoreYoY: isLast ? curated.inflation.coreYoY : pt.inflationCoreYoY,
      inflationVolatileYoY: isLast ? curated.inflation.volatileFoodYoY : pt.inflationVolatileYoY,
      creditGrowthYoY: isLast ? curated.creditGrowthYoY.value : pt.creditGrowthYoY,
      pmi: isLast ? curated.pmi.value : pt.pmi,
      ikk: isLast ? curated.ikk.value : pt.ikk,
      fxReservesUsdB: isLast ? curated.fxReserves.valueUsdB : pt.fxReservesUsdB,
      tradeBalanceUsdB: isLast ? curated.tradeBalance.valueUsdB : pt.tradeBalanceUsdB,
      apbnDeficitPctGdp: isLast ? curated.apbnDeficitPctGdp.value : pt.apbnDeficitPctGdp,
      usdIdrEndMonth: liveUsd ?? (isLast ? latestUsdIdr : pt.usdIdrEndMonth),
      ffr: liveFfr ?? (isLast ? latestFfr : pt.ffr),
    };
  });

  return { history: synced, usdIdrLiveMonths, ffrLiveMonths };
}

function appendOrUpdateSparkline(
  existing: Array<{ date: string; value: number }>,
  dateLabel: string,
  newValue: number
): Array<{ date: string; value: number }> {
  const copy = [...existing];
  const last = copy[copy.length - 1];
  if (last && last.date === dateLabel) {
    copy[copy.length - 1] = { date: dateLabel, value: newValue };
    return copy;
  }
  copy.push({ date: dateLabel, value: newValue });
  return copy.slice(-30);
}

async function main() {
  const forceAll = process.argv.includes("--force-all");
  const wib = getWibNow();
  const gateNotes: GateAuditNote[] = [];
  let tavilyCreditsUsed = 0;

  console.log("=================================================================");
  console.log(
    `ECONOMIST DAILY | AUTO-UPDATE 21 INDIKATOR (${wib.displayDate}, ${wib.displayTime})`
  );
  if (forceAll) {
    console.log("Mode Eksekusi: --force-all (Menyapu seluruh jalur harian + bulanan)");
  }
  console.log("=================================================================");

  // Load existing healthy files
  const existingData: MacroData = macroDataSchema.parse(
    JSON.parse(fs.readFileSync(LATEST_MACRO_PATH, "utf8"))
  );
  const curated: MonthlyCurated = monthlyCuratedSchema.parse(
    JSON.parse(fs.readFileSync(CURATED_PATH, "utf8"))
  );
  const baseHistory: MonthlyPoint[] = historyMonthlySchema.parse(
    JSON.parse(fs.readFileSync(HISTORY_PATH, "utf8"))
  );
  const officialSchedule: ReleaseEvent[] = officialScheduleSchema.parse(
    JSON.parse(fs.readFileSync(SCHEDULE_PATH, "utf8"))
  );

  const fredApiKey = process.env.FRED_API_KEY?.trim() || "";
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const tavilyApiKey = process.env.TAVILY_API_KEY?.trim() || "";

  // =========================================================================
  // PHASE 1: DIRECT LIVE MARKET & GLOBAL APIS (Frankfurter, FRED, Yahoo ^JKSE)
  // =========================================================================
  let usdIdrSeries: SeriesResult | null = null;
  let dailyUsdIdr = existingData.dailyPulse.usdIdr;
  try {
    usdIdrSeries = await fetchFrankfurterUsdIdr(wib.asOfDate);
    dailyUsdIdr = {
      value: usdIdrSeries.value,
      previousValue: usdIdrSeries.previousValue,
      unit: "IDR",
      sourceLabel: "Ref. Pasar ECB (Frankfurter)",
      period: formatIdShortDateFromIso(usdIdrSeries.latestDateIso),
      sourceUrl: "https://www.frankfurter.dev",
      sparkline30d: usdIdrSeries.sparkline30d,
    };
  } catch (err) {
    console.warn(`[WARN] Frankfurter USD/IDR fallback (tanggal asli dipertahankan): ${String(err)}`);
  }

  let ffrSeries: SeriesResult | null = null;
  let ust10ySeries: SeriesResult | null = null;
  let brentSeries: SeriesResult | null = null;
  let broadUsdSeries: SeriesResult | null = null;
  let dollarIsLive = false;

  let curatedFfr = existingData.curatedIndicators.ffr;
  let curatedUst10y = existingData.curatedIndicators.ust10y;
  let dailyBrent = existingData.dailyPulse.brent;
  let dailyDollar = existingData.dailyPulse.dxy;

  if (fredApiKey) {
    const [ffrRes, ustRes, brentRes, broadRes] = await Promise.allSettled([
      fetchFredSeries("DFEDTARU", fredApiKey, { compareAgainstDaysBack: 30 }),
      fetchFredSeries("DGS10", fredApiKey),
      fetchFredSeries("DCOILBRENTEU", fredApiKey),
      fetchFredSeries("DTWEXBGS", fredApiKey),
    ]);

    if (ffrRes.status === "fulfilled") {
      ffrSeries = ffrRes.value;
      curatedFfr = {
        value: ffrSeries.value,
        previousValue: ffrSeries.previousValue,
        period: formatIdShortDateFromIso(ffrSeries.latestDateIso),
        source: "Federal Reserve (FRED DFEDTARU)",
      };
    } else {
      console.warn(`[WARN] FRED DFEDTARU fallback: ${String(ffrRes.reason)}`);
    }

    if (ustRes.status === "fulfilled") {
      ust10ySeries = ustRes.value;
      curatedUst10y = {
        value: ust10ySeries.value,
        previousValue: ust10ySeries.previousValue,
        period: formatIdShortDateFromIso(ust10ySeries.latestDateIso),
        source: "US Treasury (FRED DGS10)",
      };
    } else {
      console.warn(`[WARN] FRED DGS10 fallback: ${String(ustRes.reason)}`);
    }

    if (brentRes.status === "fulfilled") {
      brentSeries = brentRes.value;
      dailyBrent = {
        value: brentSeries.value,
        previousValue: brentSeries.previousValue,
        unit: "USD/barel",
        sourceLabel: "FRED DCOILBRENTEU",
        period: formatIdShortDateFromIso(brentSeries.latestDateIso),
        sourceUrl: "https://fred.stlouisfed.org/series/DCOILBRENTEU",
        sparkline30d: brentSeries.sparkline30d,
      };
    } else {
      console.warn(`[WARN] FRED DCOILBRENTEU fallback: ${String(brentRes.reason)}`);
    }

    if (broadRes.status === "fulfilled") {
      broadUsdSeries = broadRes.value;
      dollarIsLive = true;
      dailyDollar = {
        value: broadUsdSeries.value,
        previousValue: broadUsdSeries.previousValue,
        unit: "Indeks",
        sourceLabel: "Indeks Dolar Luas AS / Broad USD (FRED DTWEXBGS)",
        period: formatIdShortDateFromIso(broadUsdSeries.latestDateIso),
        sourceUrl: "https://fred.stlouisfed.org/series/DTWEXBGS",
        sparkline30d: broadUsdSeries.sparkline30d,
      };
    } else {
      console.warn(`[WARN] FRED DTWEXBGS fallback: ${String(broadRes.reason)}`);
    }
  }

  let ihsgIsLive = false;
  let dailyIhsg = existingData.dailyPulse.ihsg;
  try {
    const ihsgSeries = await fetchYahooChartSeries("^JKSE", 2000, 20000, 1);
    ihsgIsLive = true;
    dailyIhsg = {
      value: ihsgSeries.value,
      previousValue: ihsgSeries.previousValue,
      unit: "Poin",
      sourceLabel: "BEI (^JKSE)",
      period: formatIdShortDateFromIso(ihsgSeries.latestDateIso),
      sourceUrl: "https://finance.yahoo.com/quote/%5EJKSE",
      sparkline30d: ihsgSeries.sparkline30d,
    };
  } catch (err) {
    console.warn(`[WARN] IHSG (^JKSE) fallback: ${String(err)}`);
  }

  // =========================================================================
  // PHASE 2: TAVILY SEARCH GROUNDING + GEMINI ZERO-HALLUCINATION EXTRACTION
  // =========================================================================
  const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

  let dailySbn10y = {
    ...existingData.dailyPulse.sbn10y,
    ust10yValue: curatedUst10y.value,
    ust10yPreviousValue: curatedUst10y.previousValue,
  };
  let sbn10yAutoGrounded = false;
  let dailyMacroNewsItems: TavilyResultItem[] = [];

  if (tavilyApiKey && ai) {
    // --- 2A. DAILY TAVILY QUERIES (2 credits: SBN 10Y + Macro News Context) ---
    console.log("\n[Tavily Harian] Menjalankan 2 kueri harian (Yield SBN 10Y & Konteks Berita Makro)...");
    const yearTag = `${wib.year}`;
    const recentMonthTag = `${wib.monthNameLong} ${wib.year}`;

    const [sbnSearchRes, newsSearchRes] = await Promise.allSettled([
      searchTavily(
        tavilyApiKey,
        `Indonesia 10 year government bond yield SBN 10 tahun terbaru ${recentMonthTag}`
      ),
      searchTavily(
        tavilyApiKey,
        `ekonomi makro Indonesia terbaru Bank Indonesia BI-Rate Rupiah inflasi APBN The Fed ${recentMonthTag}`
      ),
    ]);

    if (sbnSearchRes.status === "fulfilled") {
      tavilyCreditsUsed += 1;
      const sbnItems = sbnSearchRes.value;
      const sbnCorpus = buildRawCorpus(sbnItems);

      try {
        const sbnPrompt = `Ekstrak imbal hasil (yield) obligasi pemerintah Indonesia tenor 10 tahun (Yield SBN 10Y / Indonesia 10Y Bond Yield) terbaru dari potongan hasil pencarian berikut.

${formatTavilyResultsForPrompt("Yield SBN 10 Tahun RI", sbnItems)}

ATURAN KETAT:
- value wajib berupa angka persen dalam rentang 4.0 sampai 12.0 (contoh: 7.05). Jangan ekstrak yield US Treasury AS! Pastikan itu milik Indonesia (SBN / INDOGB / ID10Y).
- previousValue (opsional): angka sebelumnya jika disebutkan.
- evidenceQuote wajib kutipan kalimat pendek PERSIS dari potongan di atas yang memuat angka tersebut.
- confidence = "high" HANYA jika angka Yield SBN 10Y Indonesia terbaru tertulis jelas dan tidak ambigu.`;

        const { parsed } = await callGeminiStructuredJson(
          ai,
          sbnPrompt,
          {
            type: Type.OBJECT,
            properties: { sbn10y: singleExtractionSchemaProps },
            required: ["sbn10y"],
          },
          "SBN 10Y"
        );
        const sbnExt = extractedFieldSchema.parse((parsed as { sbn10y: unknown }).sbn10y);

        if (
          sbnExt.confidence === "high" &&
          typeof sbnExt.value === "number" &&
          sbnExt.value >= 4.0 &&
          sbnExt.value <= 12.0
        ) {
          const evCheck = verifyEvidenceContainsNumber(
            sbnExt.value,
            sbnExt.evidenceQuote,
            sbnCorpus
          );
          if (evCheck.ok) {
            const nextVal = Number(sbnExt.value.toFixed(2));
            const prevVal =
              typeof sbnExt.previousValue === "number" &&
              sbnExt.previousValue >= 4.0 &&
              sbnExt.previousValue <= 12.0
                ? Number(sbnExt.previousValue.toFixed(2))
                : nextVal !== dailySbn10y.value
                  ? dailySbn10y.value
                  : dailySbn10y.previousValue;

            dailySbn10y = {
              value: nextVal,
              previousValue: prevVal,
              ust10yValue: curatedUst10y.value,
              ust10yPreviousValue: curatedUst10y.previousValue,
              unit: "%",
              sourceLabel: `${sanitizeIndonesianText(sbnExt.sourceName || "Ref. Pasar SBN 10Y")} & FRED DGS10`,
              period: sanitizeIndonesianText(sbnExt.periodLabel || wib.displayShortDate),
              sourceUrl: isValidHttpUrl(sbnExt.sourceUrl)
                ? sbnExt.sourceUrl
                : sbnItems[0]?.url,
              sparkline30d: appendOrUpdateSparkline(
                dailySbn10y.sparkline30d,
                formatShortSparkDate(wib.asOfDate),
                nextVal
              ),
            };
            sbn10yAutoGrounded = true;
            gateNotes.push({
              indicator: "Yield SBN 10 Tahun",
              outcome: "UPDATED",
              reason: `Lolos Gate (${formatIdNumber(nextVal, 2)}%, sumber ${shortenUrl(dailySbn10y.sourceUrl)})`,
            });
          } else {
            gateNotes.push({
              indicator: "Yield SBN 10 Tahun",
              outcome: "FALLBACK",
              reason: `Gagal verifikasi bukti: ${evCheck.reason} (pertahankan ${formatIdNumber(dailySbn10y.value, 2)}% per ${dailySbn10y.period})`,
            });
          }
        } else {
          gateNotes.push({
            indicator: "Yield SBN 10 Tahun",
            outcome: "FALLBACK",
            reason: `Confidence=${sbnExt.confidence ?? "none"} atau nilai di luar batas 4%-12% (pertahankan ${formatIdNumber(dailySbn10y.value, 2)}% per ${dailySbn10y.period})`,
          });
        }
      } catch (err) {
        gateNotes.push({
          indicator: "Yield SBN 10 Tahun",
          outcome: "FALLBACK",
          reason: `Error ekstraksi Gemini: ${String(err).slice(0, 90)}`,
        });
      }
    } else {
      gateNotes.push({
        indicator: "Yield SBN 10 Tahun",
        outcome: "FALLBACK",
        reason: `Tavily gagal: ${String(sbnSearchRes.reason).slice(0, 90)}`,
      });
    }

    if (newsSearchRes.status === "fulfilled") {
      tavilyCreditsUsed += 1;
      dailyMacroNewsItems = newsSearchRes.value;
    }

    // --- 2B. MONTHLY / QUARTERLY DOMESTIC INDICATORS (8 focused queries with Smart Frequency Gating) ---
    const gating = shouldRunMonthlySync(forceAll, curated, officialSchedule, wib.asOfDate);
    console.log(
      `\n[Tavily Bulanan] Keputusan Smart Frequency Gating: ${gating.run ? "JALANKAN 8 KUERI TERFOKUS" : "LEWATI"} (${gating.reason})`
    );

    if (gating.run) {
      const monthWindow = `${wib.prevMonthNameLong} ${wib.monthNameLong} ${yearTag}`;
      const querySpecs = [
        {
          key: "inflasi",
          query: `inflasi IHK YoY inflasi inti volatile food Indonesia BPS terbaru ${monthWindow}`,
        },
        {
          key: "bi_kredit",
          query: `BI-Rate suku bunga acuan pertumbuhan kredit perbankan YoY Bank Indonesia terbaru ${monthWindow}`,
        },
        {
          key: "npl",
          query: `NPL gross rasio kredit macet perbankan Indonesia OJK terbaru ${yearTag}`,
        },
        {
          key: "pdb_neraca",
          query: `pertumbuhan ekonomi PDB YoY neraca perdagangan surplus Indonesia BPS terbaru ${monthWindow}`,
        },
        {
          key: "cadev",
          query: `cadangan devisa Indonesia USD miliar bulan impor Bank Indonesia terbaru ${monthWindow}`,
        },
        {
          key: "pmi",
          query: `PMI Manufaktur Indonesia S&P Global terbaru ${monthWindow}`,
        },
        {
          key: "ikk_ipr",
          query: `Indeks Keyakinan Konsumen IKK Indeks Penjualan Riil IPR YoY Bank Indonesia terbaru ${monthWindow}`,
        },
        {
          key: "apbn",
          query: `realisasi defisit APBN KiTa persen PDB Kementerian Keuangan terbaru ${monthWindow}`,
        },
      ] as const;

      // Run in two clean parallel waves of 4 queries to respect API concurrency smoothly
      const tavilyMap = new Map<string, TavilyResultItem[]>();
      for (const batch of [querySpecs.slice(0, 4), querySpecs.slice(4, 8)]) {
        const batchResults = await Promise.allSettled(
          batch.map((spec) => searchTavily(tavilyApiKey, spec.query))
        );
        batch.forEach((spec, idx) => {
          const res = batchResults[idx];
          if (res.status === "fulfilled") {
            tavilyCreditsUsed += 1;
            tavilyMap.set(spec.key, res.value);
          } else {
            console.warn(`  [Tavily ${spec.key}] Gagal: ${String(res.reason)}`);
            tavilyMap.set(spec.key, []);
          }
        });
      }

      // Extraction Group A: Moneter, Harga & Konsumsi (BI-Rate, Kredit, NPL, Inflasi, IKK, IPR)
      const groupAItems = [
        ...(tavilyMap.get("inflasi") ?? []),
        ...(tavilyMap.get("bi_kredit") ?? []),
        ...(tavilyMap.get("npl") ?? []),
        ...(tavilyMap.get("ikk_ipr") ?? []),
      ];
      const groupACorpus = buildRawCorpus(groupAItems);

      const groupAPrompt = `Anda adalah ekstraktor data statistik makroekonomi Indonesia yang SANGAT KETAT.
Tanggal hari ini: ${wib.displayDate}. Ekstrak angka rilis resmi TERBARU dari potongan berita Tavily berikut. JANGAN PERNAH menebak atau mengarang angka.

${formatTavilyResultsForPrompt("1. Inflasi BPS (IHK, Inti, Volatile Food)", tavilyMap.get("inflasi") ?? [])}

${formatTavilyResultsForPrompt("2. BI-Rate & Pertumbuhan Kredit BI", tavilyMap.get("bi_kredit") ?? [])}

${formatTavilyResultsForPrompt("3. NPL Gross Perbankan OJK", tavilyMap.get("npl") ?? [])}

${formatTavilyResultsForPrompt("4. IKK & IPR Bank Indonesia", tavilyMap.get("ikk_ipr") ?? [])}

ATURAN EKSTRAKSI & SATUAN KETAT:
1. biRate: angka BI-Rate terbaru dalam % (misal 6.25), previousValue dalam % (jika disebut).
2. inflation: value = Inflasi IHK YoY (%), previousValue = Inflasi IHK bulan sebelumnya jika disebut, secondaryValue = Inflasi Inti YoY (%), tertiaryValue = Inflasi Volatile Food YoY (%).
3. creditGrowthYoY: pertumbuhan kredit perbankan YoY (%).
4. nplGross: rasio NPL Gross perbankan OJK (%).
5. ikk: Indeks Keyakinan Konsumen Bank Indonesia (kisaran 80 sampai 140).
6. iprYoY: Indeks Penjualan Riil pertumbuhan tahunan YoY (%) dari Bank Indonesia.
7. periodYYYYMM WAJIB berformat "YYYY-MM" (misal "${wib.year}-11" atau "${wib.year}-12") sesuai bulan data statistiknya (bukan bulan artikel bila datanya untuk bulan lalu).
8. evidenceQuote WAJIB kutipan pendek persis dari teks di atas yang mengandung angka value.
9. Isi confidence = "high" HANYA jika angka dan periode tertulis eksplisit tanpa keraguan. Jika tidak ada datanya, isi value: null dan confidence: "low".`;

      const groupASchema = {
        type: Type.OBJECT,
        properties: {
          biRate: singleExtractionSchemaProps,
          inflation: singleExtractionSchemaProps,
          creditGrowthYoY: singleExtractionSchemaProps,
          nplGross: singleExtractionSchemaProps,
          ikk: singleExtractionSchemaProps,
          iprYoY: singleExtractionSchemaProps,
        },
        required: ["biRate", "inflation", "creditGrowthYoY", "nplGross", "ikk", "iprYoY"],
      };

      // Extraction Group B: Sektor Riil, Eksternal & Fiskal (PDB, PMI, Cadev, Neraca Dagang, Defisit APBN)
      const groupBItems = [
        ...(tavilyMap.get("pdb_neraca") ?? []),
        ...(tavilyMap.get("cadev") ?? []),
        ...(tavilyMap.get("pmi") ?? []),
        ...(tavilyMap.get("apbn") ?? []),
      ];
      const groupBCorpus = buildRawCorpus(groupBItems);

      const groupBPrompt = `Anda adalah ekstraktor data statistik makroekonomi Indonesia yang SANGAT KETAT.
Tanggal hari ini: ${wib.displayDate}. Ekstrak angka rilis resmi TERBARU dari potongan berita Tavily berikut. JANGAN PERNAH menebak atau mengarang angka.

${formatTavilyResultsForPrompt("1. PDB YoY & Neraca Perdagangan BPS", tavilyMap.get("pdb_neraca") ?? [])}

${formatTavilyResultsForPrompt("2. Cadangan Devisa BI", tavilyMap.get("cadev") ?? [])}

${formatTavilyResultsForPrompt("3. PMI Manufaktur Indonesia", tavilyMap.get("pmi") ?? [])}

${formatTavilyResultsForPrompt("4. Realisasi Defisit APBN Kemenkeu", tavilyMap.get("apbn") ?? [])}

ATURAN EKSTRAKSI, SATUAN & TANDA WAJIB:
1. pdbYoY: pertumbuhan ekonomi PDB Indonesia YoY (%). periodYYYYMM WAJIB berformat kuartal "YYYY-Q1", "YYYY-Q2", "YYYY-Q3", atau "YYYY-Q4" (misal "${wib.year}-Q3").
2. pmi: PMI Manufaktur Indonesia S&P Global (angka indeks sekitar 45 sampai 56). periodYYYYMM berformat "YYYY-MM".
3. fxReserves: WAJIB dalam satuan USD MILIAR (contoh 150.2, BUKAN Triliun Rupiah dan BUKAN USD Juta). secondaryValue = kecukupan bulan impor (misal 6.4) jika disebutkan.
4. tradeBalance: WAJIB dalam satuan USD MILIAR. Positif untuk SURPLUS, negatif untuk DEFISIT. Jika sumber menyebut USD juta (misal USD 3.120 juta), konversi ke USD miliar (3.12). secondaryValue = jumlah bulan surplus beruntun (integer) jika disebutkan.
5. apbnDeficitPctGdp: realisasi defisit APBN dalam % PDB. KONVENSI TANDA WAJIB: nilai POSITIF untuk defisit (misal defisit 2,58% PDB ditulis 2.58; nilai negatif HANYA jika APBN surplus). Jangan ambil angka target UU 3% atau target awal APBN, ambil angka REALISASI terkini APBN KiTa / Kemenkeu.
6. evidenceQuote WAJIB kutipan pendek persis dari teks di atas yang mengandung angka value.
7. Isi confidence = "high" HANYA jika angka dan periode tertulis eksplisit tanpa keraguan. Jika tidak ada datanya, isi value: null dan confidence: "low".`;

      const groupBSchema = {
        type: Type.OBJECT,
        properties: {
          pdbYoY: singleExtractionSchemaProps,
          pmi: singleExtractionSchemaProps,
          fxReserves: singleExtractionSchemaProps,
          tradeBalance: singleExtractionSchemaProps,
          apbnDeficitPctGdp: singleExtractionSchemaProps,
        },
        required: ["pdbYoY", "pmi", "fxReserves", "tradeBalance", "apbnDeficitPctGdp"],
      };

      const [groupARes, groupBRes] = await Promise.allSettled([
        callGeminiStructuredJson(ai, groupAPrompt, groupASchema, "Ekstraksi Grup A"),
        callGeminiStructuredJson(ai, groupBPrompt, groupBSchema, "Ekstraksi Grup B"),
      ]);

      // Helper to apply Zero-Hallucination Gate + Anti-Regression to a single scalar indicator
      const evaluateGate = (
        label: string,
        rawField: unknown,
        corpus: string,
        bounds: { min: number; max: number },
        existingPeriod: string | undefined,
        existingStatus: VerificationStatus | undefined,
        options?: { allowBillionToMillion?: boolean }
      ): { accepted: true; field: ExtractedField; value: number } | { accepted: false } => {
        const parsedField = extractedFieldSchema.safeParse(rawField);
        if (!parsedField.success) {
          gateNotes.push({
            indicator: label,
            outcome: existingStatus === "AUTO-GROUNDED" ? "KEPT_VERIFIED" : "FALLBACK",
            reason: "struktur ekstraksi tidak valid",
          });
          return { accepted: false };
        }
        const f = parsedField.data;
        if (f.confidence !== "high" || typeof f.value !== "number") {
          gateNotes.push({
            indicator: label,
            outcome: existingStatus === "AUTO-GROUNDED" ? "KEPT_VERIFIED" : "FALLBACK",
            reason: `confidence=${f.confidence ?? "none"} atau angka tidak ditemukan di potongan Tavily`,
          });
          return { accepted: false };
        }
        if (f.value < bounds.min || f.value > bounds.max) {
          gateNotes.push({
            indicator: label,
            outcome: existingStatus === "AUTO-GROUNDED" ? "KEPT_VERIFIED" : "FALLBACK",
            reason: `gagal Sanity Bounds (${f.value} di luar [${bounds.min}, ${bounds.max}])`,
          });
          return { accepted: false };
        }
        const ev = verifyEvidenceContainsNumber(f.value, f.evidenceQuote, corpus, options);
        if (!ev.ok) {
          gateNotes.push({
            indicator: label,
            outcome: existingStatus === "AUTO-GROUNDED" ? "KEPT_VERIFIED" : "FALLBACK",
            reason: `gagal verifikasi bukti: ${ev.reason}`,
          });
          return { accepted: false };
        }
        const chrono = isChronologicallyAllowed(f.periodYYYYMM, existingPeriod, existingStatus);
        if (!chrono.ok) {
          gateNotes.push({
            indicator: label,
            outcome: existingStatus === "AUTO-GROUNDED" ? "KEPT_VERIFIED" : "FALLBACK",
            reason: chrono.reason ?? "ditolak gerbang kronologis",
          });
          return { accepted: false };
        }
        return { accepted: true, field: f, value: f.value };
      };

      // Apply Group A results
      if (groupARes.status === "fulfilled") {
        const gA = groupARes.value.parsed as Record<string, unknown>;

        // 1. BI-Rate (protected at 2026-12 6.25% against older 6.00% articles!)
        const biCheck = evaluateGate(
          "BI-Rate",
          gA.biRate,
          groupACorpus,
          { min: 1, max: 15 },
          curated.biRate.periodYYYYMM,
          curated.biRate.verificationStatus
        );
        if (biCheck.accepted) {
          const f = biCheck.field;
          const nextVal = Number(biCheck.value.toFixed(2));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= 1 && f.previousValue <= 15
              ? Number(f.previousValue.toFixed(2))
              : nextVal !== curated.biRate.value
                ? curated.biRate.value
                : curated.biRate.previousValue;
          curated.biRate = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.biRate.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "Bank Indonesia"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.biRate.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "BI-Rate",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 2)}%, periode ${f.periodYYYYMM})`,
          });
        }

        // 2. Inflasi IHK (+ Inti & Volatile Food)
        const inflCheck = evaluateGate(
          "Inflasi IHK (YoY)",
          gA.inflation,
          groupACorpus,
          { min: -5, max: 20 },
          curated.inflation.periodYYYYMM,
          curated.inflation.verificationStatus
        );
        if (inflCheck.accepted) {
          const f = inflCheck.field;
          const nextHeadline = Number(inflCheck.value.toFixed(2));
          const prevHeadline =
            typeof f.previousValue === "number" && f.previousValue >= -5 && f.previousValue <= 20
              ? Number(f.previousValue.toFixed(2))
              : curated.inflation.verificationStatus === "AUTO-GROUNDED" &&
                  nextHeadline !== curated.inflation.headlineYoY
                ? curated.inflation.headlineYoY
                : curated.inflation.previousHeadlineYoY;

          const coreCandidate =
            typeof f.secondaryValue === "number" &&
            f.secondaryValue >= -5 &&
            f.secondaryValue <= 20 &&
            verifyEvidenceContainsNumber(f.secondaryValue, groupACorpus, groupACorpus).ok
              ? Number(f.secondaryValue.toFixed(2))
              : curated.inflation.coreYoY;

          const vfCandidate =
            typeof f.tertiaryValue === "number" &&
            f.tertiaryValue >= -15 &&
            f.tertiaryValue <= 35 &&
            verifyEvidenceContainsNumber(f.tertiaryValue, groupACorpus, groupACorpus).ok
              ? Number(f.tertiaryValue.toFixed(2))
              : curated.inflation.volatileFoodYoY;

          curated.inflation = {
            headlineYoY: nextHeadline,
            previousHeadlineYoY: prevHeadline,
            coreYoY: coreCandidate,
            volatileFoodYoY: vfCandidate,
            period: sanitizeIndonesianText(f.periodLabel || curated.inflation.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "BPS"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.inflation.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "Inflasi IHK (YoY)",
            outcome: "UPDATED",
            reason: `Lolos Gate (IHK ${formatIdNumber(nextHeadline, 2)}%, Inti ${formatIdNumber(coreCandidate, 2)}%, VF ${formatIdNumber(vfCandidate, 2)}%, periode ${f.periodYYYYMM})`,
          });
        }

        // 3. Pertumbuhan Kredit YoY
        const kreditCheck = evaluateGate(
          "Pertumbuhan Kredit (YoY)",
          gA.creditGrowthYoY,
          groupACorpus,
          { min: -10, max: 40 },
          curated.creditGrowthYoY.periodYYYYMM,
          curated.creditGrowthYoY.verificationStatus
        );
        if (kreditCheck.accepted) {
          const f = kreditCheck.field;
          const nextVal = Number(kreditCheck.value.toFixed(2));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= -10 && f.previousValue <= 40
              ? Number(f.previousValue.toFixed(2))
              : curated.creditGrowthYoY.previousValue;
          curated.creditGrowthYoY = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.creditGrowthYoY.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "Bank Indonesia"),
            sourceUrl: isValidHttpUrl(f.sourceUrl)
              ? f.sourceUrl
              : curated.creditGrowthYoY.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "Pertumbuhan Kredit (YoY)",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 2)}%, periode ${f.periodYYYYMM})`,
          });
        }

        // 4. NPL Gross
        const nplCheck = evaluateGate(
          "NPL Gross Perbankan",
          gA.nplGross,
          groupACorpus,
          { min: 0, max: 25 },
          curated.nplGross.periodYYYYMM,
          curated.nplGross.verificationStatus
        );
        if (nplCheck.accepted) {
          const f = nplCheck.field;
          const nextVal = Number(nplCheck.value.toFixed(2));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= 0 && f.previousValue <= 25
              ? Number(f.previousValue.toFixed(2))
              : curated.nplGross.previousValue;
          curated.nplGross = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.nplGross.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "OJK"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.nplGross.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "NPL Gross Perbankan",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 2)}%, periode ${f.periodYYYYMM})`,
          });
        }

        // 5. IKK
        const ikkCheck = evaluateGate(
          "IKK (Keyakinan Konsumen)",
          gA.ikk,
          groupACorpus,
          { min: 50, max: 160 },
          curated.ikk.periodYYYYMM,
          curated.ikk.verificationStatus
        );
        if (ikkCheck.accepted) {
          const f = ikkCheck.field;
          const nextVal = Number(ikkCheck.value.toFixed(1));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= 50 && f.previousValue <= 160
              ? Number(f.previousValue.toFixed(1))
              : curated.ikk.previousValue;
          curated.ikk = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.ikk.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "Bank Indonesia"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.ikk.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "IKK (Keyakinan Konsumen)",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 1)}, periode ${f.periodYYYYMM})`,
          });
        }

        // 6. IPR YoY
        const iprCheck = evaluateGate(
          "IPR (Penjualan Riil YoY)",
          gA.iprYoY,
          groupACorpus,
          { min: -40, max: 40 },
          curated.iprYoY.periodYYYYMM,
          curated.iprYoY.verificationStatus
        );
        if (iprCheck.accepted) {
          const f = iprCheck.field;
          const nextVal = Number(iprCheck.value.toFixed(1));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= -40 && f.previousValue <= 40
              ? Number(f.previousValue.toFixed(1))
              : curated.iprYoY.previousValue;
          curated.iprYoY = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.iprYoY.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "Bank Indonesia"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.iprYoY.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "IPR (Penjualan Riil YoY)",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 1)}%, periode ${f.periodYYYYMM})`,
          });
        }
      } else {
        console.warn(`[WARN] Ekstraksi Grup A gagal: ${String(groupARes.reason)}`);
      }

      // Apply Group B results
      if (groupBRes.status === "fulfilled") {
        const gB = groupBRes.value.parsed as Record<string, unknown>;

        // 7. PDB YoY
        const pdbCheck = evaluateGate(
          "Pertumbuhan PDB (YoY)",
          gB.pdbYoY,
          groupBCorpus,
          { min: -15, max: 20 },
          curated.pdbYoY.periodYYYYMM,
          curated.pdbYoY.verificationStatus
        );
        if (pdbCheck.accepted) {
          const f = pdbCheck.field;
          const nextVal = Number(pdbCheck.value.toFixed(2));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= -15 && f.previousValue <= 20
              ? Number(f.previousValue.toFixed(2))
              : curated.pdbYoY.previousValue;
          curated.pdbYoY = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.pdbYoY.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "BPS"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.pdbYoY.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "Pertumbuhan PDB (YoY)",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 2)}%, periode ${f.periodYYYYMM})`,
          });
        }

        // 8. PMI Manufaktur
        const pmiCheck = evaluateGate(
          "PMI Manufaktur",
          gB.pmi,
          groupBCorpus,
          { min: 20, max: 80 },
          curated.pmi.periodYYYYMM,
          curated.pmi.verificationStatus
        );
        if (pmiCheck.accepted) {
          const f = pmiCheck.field;
          const nextVal = Number(pmiCheck.value.toFixed(1));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= 20 && f.previousValue <= 80
              ? Number(f.previousValue.toFixed(1))
              : curated.pmi.previousValue;
          curated.pmi = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.pmi.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "S&P Global"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.pmi.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "PMI Manufaktur",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 1)}, periode ${f.periodYYYYMM})`,
          });
        }

        // 9. Cadangan Devisa (USD Miliar)
        const cadevCheck = evaluateGate(
          "Cadangan Devisa",
          gB.fxReserves,
          groupBCorpus,
          { min: 50, max: 300 },
          curated.fxReserves.periodYYYYMM,
          curated.fxReserves.verificationStatus
        );
        if (cadevCheck.accepted) {
          const f = cadevCheck.field;
          const nextVal = Number(cadevCheck.value.toFixed(1));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= 50 && f.previousValue <= 300
              ? Number(f.previousValue.toFixed(1))
              : curated.fxReserves.previousValueUsdB;
          const monthsImp =
            typeof f.secondaryValue === "number" &&
            f.secondaryValue >= 1 &&
            f.secondaryValue <= 20
              ? Number(f.secondaryValue.toFixed(1))
              : curated.fxReserves.monthsOfImports;
          curated.fxReserves = {
            valueUsdB: nextVal,
            previousValueUsdB: prevVal,
            monthsOfImports: monthsImp,
            period: sanitizeIndonesianText(f.periodLabel || curated.fxReserves.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "Bank Indonesia"),
            sourceUrl: isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : curated.fxReserves.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "Cadangan Devisa",
            outcome: "UPDATED",
            reason: `Lolos Gate (USD ${formatIdNumber(nextVal, 1)} M, ${formatIdNumber(monthsImp, 1)} bln impor, periode ${f.periodYYYYMM})`,
          });
        }

        // 10. Neraca Perdagangan (USD Miliar, allows USD million in snippet)
        const tradeCheck = evaluateGate(
          "Neraca Perdagangan",
          gB.tradeBalance,
          groupBCorpus,
          { min: -15, max: 20 },
          curated.tradeBalance.periodYYYYMM,
          curated.tradeBalance.verificationStatus,
          { allowBillionToMillion: true }
        );
        if (tradeCheck.accepted) {
          const f = tradeCheck.field;
          const nextVal = Number(tradeCheck.value.toFixed(2));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= -15 && f.previousValue <= 20
              ? Number(f.previousValue.toFixed(2))
              : curated.tradeBalance.previousValueUsdB;
          const streak =
            typeof f.secondaryValue === "number" &&
            Number.isInteger(f.secondaryValue) &&
            f.secondaryValue >= 0 &&
            f.secondaryValue <= 300
              ? f.secondaryValue
              : curated.tradeBalance.consecutiveSurplusMonths;
          curated.tradeBalance = {
            valueUsdB: nextVal,
            previousValueUsdB: prevVal,
            consecutiveSurplusMonths: streak,
            period: sanitizeIndonesianText(f.periodLabel || curated.tradeBalance.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "BPS"),
            sourceUrl: isValidHttpUrl(f.sourceUrl)
              ? f.sourceUrl
              : curated.tradeBalance.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "Neraca Perdagangan",
            outcome: "UPDATED",
            reason: `Lolos Gate (USD ${formatIdNumber(nextVal, 2)} M, periode ${f.periodYYYYMM})`,
          });
        }

        // 11. Defisit APBN (% PDB, positive for deficit)
        const apbnCheck = evaluateGate(
          "Defisit APBN (% PDB)",
          gB.apbnDeficitPctGdp,
          groupBCorpus,
          { min: -10, max: 10 },
          curated.apbnDeficitPctGdp.periodYYYYMM,
          curated.apbnDeficitPctGdp.verificationStatus
        );
        if (apbnCheck.accepted) {
          const f = apbnCheck.field;
          const nextVal = Number(apbnCheck.value.toFixed(2));
          const prevVal =
            typeof f.previousValue === "number" && f.previousValue >= -10 && f.previousValue <= 10
              ? Number(f.previousValue.toFixed(2))
              : curated.apbnDeficitPctGdp.previousValue;
          curated.apbnDeficitPctGdp = {
            value: nextVal,
            previousValue: prevVal,
            period: sanitizeIndonesianText(f.periodLabel || curated.apbnDeficitPctGdp.period),
            periodYYYYMM: f.periodYYYYMM!,
            source: sanitizeIndonesianText(f.sourceName || "Kementerian Keuangan RI"),
            sourceUrl: isValidHttpUrl(f.sourceUrl)
              ? f.sourceUrl
              : curated.apbnDeficitPctGdp.sourceUrl,
            verificationStatus: "AUTO-GROUNDED",
            verifiedAt: wib.asOfDate,
          };
          gateNotes.push({
            indicator: "Defisit APBN (% PDB)",
            outcome: "UPDATED",
            reason: `Lolos Gate (${formatIdNumber(nextVal, 2)}% PDB, periode ${f.periodYYYYMM})`,
          });
        }
      } else {
        console.warn(`[WARN] Ekstraksi Grup B gagal: ${String(groupBRes.reason)}`);
      }

      curated.lastReviewed = wib.asOfDate;
      curated.lastMonthlySync = wib.asOfDate;
    }
  } else {
    console.warn("[WARN] TAVILY_API_KEY atau GEMINI_API_KEY kosong. Melewati Tavily Grounding.");
  }

  // =========================================================================
  // PHASE 3: DERIVED METRICS, ROLLING 12M HISTORY & RELEASE RADAR
  // =========================================================================
  const realInterestRate = calculateRealInterestRate(
    curated.biRate.value,
    curated.inflation.headlineYoY
  );
  const spreadBiFfrBps = calculateSpreadBps(curated.biRate.value, curatedFfr.value);
  const spreadSbnUstBps = calculateSpreadBps(dailySbn10y.value, curatedUst10y.value);

  const {
    history: mergedHistory,
    usdIdrLiveMonths,
    ffrLiveMonths,
  } = upsertRollingHistory12m(
    baseHistory,
    curated,
    usdIdrSeries?.monthlyByIso ?? null,
    ffrSeries?.monthlyByIso ?? null,
    dailyUsdIdr.value,
    curatedFfr.value,
    wib.isoMonth
  );

  const upcomingRadar = buildUpcomingReleaseRadar(
    officialSchedule,
    wib.asOfDate,
    curated,
    curatedFfr.value
  );

  // =========================================================================
  // PHASE 4: MORNING MACRO BRIEF SYNTHESIS (LIVE NUMBERS + TAVILY NEWS CONTEXT)
  // =========================================================================
  let finalMorningBrief = sanitizeMorningBrief(existingData.morningBrief);
  let briefModelUsed = "FALLBACK (narasi sebelumnya)";

  if (ai) {
    try {
      const biRateDeltaBps = calculateRateDeltaBps(
        curated.biRate.value,
        curated.biRate.previousValue
      );
      const biRateChangeText = formatPolicyRateChange(
        curated.biRate.value,
        curated.biRate.previousValue
      );
      const derivedStanceValue =
        biRateDeltaBps > 0
          ? `Ketat / Pro-Stabilitas (${formatIdNumber(curated.biRate.value, 2)}%, +${biRateDeltaBps} bps)`
          : biRateDeltaBps < 0
            ? `Longgar / Pro-Pertumbuhan (${formatIdNumber(curated.biRate.value, 2)}%, ${biRateDeltaBps} bps)`
            : realInterestRate >= 2.5
              ? `Hati-hati / Pro-Stabilitas (${formatIdNumber(curated.biRate.value, 2)}%)`
              : `Netral (${formatIdNumber(curated.biRate.value, 2)}%)`;

      const briefPrompt = `Anda adalah editor makroekonomi bergaya The Economist untuk pembaca Indonesia.
Susun Morning Macro Brief yang 100% SELARAS dengan angka aktual berikut dan konteks berita Tavily di bawahnya.

ANGKA AKTUAL DASBOR (${wib.displayDate}, ${wib.displayTime}):
- BI-Rate: ${formatIdNumber(curated.biRate.value, 2)}% (${biRateChangeText}, periode ${curated.biRate.period})
- Stance Moneter baku: ${derivedStanceValue}
- Inflasi IHK YoY: ${formatIdNumber(curated.inflation.headlineYoY, 2)}% (Inti ${formatIdNumber(curated.inflation.coreYoY, 2)}%, Volatile Food ${formatIdNumber(curated.inflation.volatileFoodYoY, 2)}%, periode ${curated.inflation.period})
- Suku Bunga Riil Ex-Post: ${formatIdNumber(realInterestRate, 2)}%
- Kurs USD/IDR: ${formatIdCurrency(dailyUsdIdr.value)} (sebelumnya ${formatIdCurrency(dailyUsdIdr.previousValue)}, per ${dailyUsdIdr.period})
- Yield SBN 10Y: ${formatIdNumber(dailySbn10y.value, 2)}% | US Treasury 10Y: ${formatIdNumber(curatedUst10y.value, 2)}% | Spread SBN-UST: +${spreadSbnUstBps} bps
- Fed Funds Rate (FFR): ${formatIdNumber(curatedFfr.value, 2)}% | Spread BI-FFR: +${spreadBiFfrBps} bps
- Cadangan Devisa: USD ${formatIdNumber(curated.fxReserves.valueUsdB, 1)} miliar (${formatIdNumber(curated.fxReserves.monthsOfImports, 1)} bln impor, ${curated.fxReserves.period})
- Neraca Perdagangan: USD ${formatIdNumber(curated.tradeBalance.valueUsdB, 2)} miliar (${curated.tradeBalance.period})
- Defisit APBN: ${formatIdNumber(curated.apbnDeficitPctGdp.value, 2)}% PDB (${curated.apbnDeficitPctGdp.period})
- Minyak Brent: USD ${formatIdNumber(dailyBrent.value, 2)}/barel | Broad USD: ${formatIdNumber(dailyDollar.value, 2)} | IHSG: ${formatIdNumber(dailyIhsg.value, 1)}

KONTEKS BERITA TAVILY HARI INI:
${formatTavilyResultsForPrompt("Berita Makro Terkini", dailyMacroNewsItems)}

ATURAN KETAT:
1. "summary" wajib 1 paragraf padat berisi 3 sampai 4 kalimat Bahasa Indonesia lugas yang merangkai hubungan sebab-akibat antara BI-Rate, Inflasi, Cadangan Devisa, Kurs USD/IDR, APBN, dan The Fed hari ini.
2. DILARANG KERAS memakai tanda pisah panjang (em-dash) di seluruh teks. Gunakan koma, titik dua, atau tanda kurung.
3. "statuses":
   - monetaryStance: label "Stance Moneter", value "${derivedStanceValue}", tone "policy"
   - externalPressure: label "Tekanan Eksternal", tone "warning" / "danger" / "safe"
   - inflationZone: label "Zona Inflasi", tone "safe" / "warning" / "danger"
4. "sources": 3 sampai 4 sumber resmi/kredibel dengan URL valid https:// (prioritaskan URL resmi BI/BPS/Kemenkeu/FRED atau URL dari berita Tavily di atas).`;

      const briefSchema = {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          statuses: {
            type: Type.OBJECT,
            properties: {
              monetaryStance: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  tone: { type: Type.STRING },
                },
                required: ["label", "value", "tone"],
              },
              externalPressure: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  tone: { type: Type.STRING },
                },
                required: ["label", "value", "tone"],
              },
              inflationZone: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  tone: { type: Type.STRING },
                },
                required: ["label", "value", "tone"],
              },
            },
            required: ["monetaryStance", "externalPressure", "inflationZone"],
          },
          summary: { type: Type.STRING },
          sources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                url: { type: Type.STRING },
              },
              required: ["name", "url"],
            },
          },
        },
        required: ["headline", "statuses", "summary", "sources"],
      };

      const { parsed, modelUsed } = await callGeminiStructuredJson(
        ai,
        briefPrompt,
        briefSchema,
        "Morning Brief"
      );
      const validatedBrief = morningBriefSchema.parse(parsed);
      const validSources = validatedBrief.sources.filter((s) => s.url.startsWith("https://"));

      finalMorningBrief = sanitizeMorningBrief({
        ...validatedBrief,
        statuses: {
          monetaryStance: {
            label: "Stance Moneter",
            value: derivedStanceValue,
            tone: "policy",
          },
          externalPressure: {
            ...validatedBrief.statuses.externalPressure,
            label: "Tekanan Eksternal",
          },
          inflationZone: {
            ...validatedBrief.statuses.inflationZone,
            label: "Zona Inflasi",
          },
        },
        sources:
          validSources.length > 0
            ? validSources.slice(0, 4)
            : [
                { name: "Bank Indonesia", url: "https://www.bi.go.id" },
                { name: "Badan Pusat Statistik", url: "https://www.bps.go.id" },
                { name: "Kementerian Keuangan RI", url: "https://www.kemenkeu.go.id" },
                { name: "Federal Reserve (FRED)", url: "https://fred.stlouisfed.org" },
              ],
      });
      briefModelUsed = `LIVE (${modelUsed} + Tavily News)`;
    } catch (err) {
      console.warn(`[WARN] Sintesis Morning Brief fallback: ${String(err)}`);
    }
  }

  // =========================================================================
  // PHASE 5: VALIDATE WITH ZOD SANITY BOUNDS & AUTO-PERSIST CACHE + OUTPUT
  // =========================================================================
  const coreLiveCount = [usdIdrSeries, ffrSeries, ust10ySeries, brentSeries, broadUsdSeries].filter(
    Boolean
  ).length;
  const resolvedMode: MacroData["meta"]["mode"] = coreLiveCount >= 2 ? "live" : "fallback";

  const candidateData: MacroData = {
    meta: {
      asOfTimestamp: wib.asOfTimestamp,
      asOfDate: wib.asOfDate,
      displayDate: wib.displayDate,
      displayTime: wib.displayTime,
      mode: resolvedMode,
      version: "1.0",
    },
    morningBrief: finalMorningBrief,
    dailyPulse: {
      usdIdr: dailyUsdIdr,
      sbn10y: dailySbn10y,
      dxy: dailyDollar,
      brent: dailyBrent,
      ihsg: dailyIhsg,
    },
    releaseRadar: upcomingRadar,
    monthlyHistory: mergedHistory,
    curatedIndicators: {
      pdbYoY: curated.pdbYoY,
      pmi: curated.pmi,
      ikk: curated.ikk,
      iprYoY: curated.iprYoY,
      biRate: curated.biRate,
      inflation: curated.inflation,
      creditGrowthYoY: curated.creditGrowthYoY,
      nplGross: curated.nplGross,
      fxReserves: curated.fxReserves,
      tradeBalance: curated.tradeBalance,
      apbnDeficitPctGdp: curated.apbnDeficitPctGdp,
      ffr: curatedFfr,
      ust10y: curatedUst10y,
    },
  };

  const validatedCurated = monthlyCuratedSchema.safeParse(curated);
  const validatedHistory = historyMonthlySchema.safeParse(mergedHistory);
  const validatedOutput = macroDataSchema.safeParse(candidateData);

  if (!validatedCurated.success || !validatedHistory.success || !validatedOutput.success) {
    console.error("\n[ERROR FATAL] Validasi Zod Sanity Bounds GAGAL! File lama TIDAK DITIMPA.");
    if (!validatedCurated.success) console.error("Curated:", validatedCurated.error.format());
    if (!validatedHistory.success) console.error("History:", validatedHistory.error.format());
    if (!validatedOutput.success) console.error("Output:", validatedOutput.error.format());
    process.exit(1);
  }

  const serializedOutput = JSON.stringify(validatedOutput.data, null, 2);
  if (serializedOutput.includes("\u2014")) {
    console.error("\n[ERROR FATAL] Terdeteksi karakter em-dash pada output JSON! File lama dipertahankan.");
    process.exit(1);
  }

  // Persist verified cache, rolling 12-month history, and final static macro JSON
  fs.writeFileSync(CURATED_PATH, `${JSON.stringify(validatedCurated.data, null, 2)}\n`, "utf8");
  fs.writeFileSync(HISTORY_PATH, `${JSON.stringify(validatedHistory.data, null, 2)}\n`, "utf8");
  fs.writeFileSync(LATEST_MACRO_PATH, `${serializedOutput}\n`, "utf8");

  // =========================================================================
  // PHASE 6: TRANSPARENT 21-INDICATOR AUDIT TABLE & GATE REPORT
  // =========================================================================
  const statusOfCurated = (s?: VerificationStatus) =>
    s === "AUTO-GROUNDED" ? "AUTO-GROUNDED" : "FALLBACK";

  const fullAudit21: Array<[string, string, string, string, string]> = [
    [
      "Pertumbuhan PDB (YoY)",
      `${formatIdNumber(curated.pdbYoY.value, 2)}%`,
      curated.pdbYoY.period,
      `${curated.pdbYoY.source} (${shortenUrl(curated.pdbYoY.sourceUrl)})`,
      statusOfCurated(curated.pdbYoY.verificationStatus),
    ],
    [
      "PMI Manufaktur",
      `${formatIdNumber(curated.pmi.value, 1)}`,
      curated.pmi.period,
      `${curated.pmi.source} (${shortenUrl(curated.pmi.sourceUrl)})`,
      statusOfCurated(curated.pmi.verificationStatus),
    ],
    [
      "IKK (Keyakinan Konsumen)",
      `${formatIdNumber(curated.ikk.value, 1)}`,
      curated.ikk.period,
      `${curated.ikk.source} (${shortenUrl(curated.ikk.sourceUrl)})`,
      statusOfCurated(curated.ikk.verificationStatus),
    ],
    [
      "IPR (Penjualan Riil YoY)",
      `${formatIdNumber(curated.iprYoY.value, 1)}%`,
      curated.iprYoY.period,
      `${curated.iprYoY.source} (${shortenUrl(curated.iprYoY.sourceUrl)})`,
      statusOfCurated(curated.iprYoY.verificationStatus),
    ],
    [
      "BI-Rate",
      `${formatIdNumber(curated.biRate.value, 2)}%`,
      curated.biRate.period,
      `${curated.biRate.source} (${shortenUrl(curated.biRate.sourceUrl)})`,
      statusOfCurated(curated.biRate.verificationStatus),
    ],
    [
      "Inflasi IHK (YoY)",
      `${formatIdNumber(curated.inflation.headlineYoY, 2)}% (Inti ${formatIdNumber(curated.inflation.coreYoY, 2)}% / VF ${formatIdNumber(curated.inflation.volatileFoodYoY, 2)}%)`,
      curated.inflation.period,
      `${curated.inflation.source} (${shortenUrl(curated.inflation.sourceUrl)})`,
      statusOfCurated(curated.inflation.verificationStatus),
    ],
    [
      "Suku Bunga Riil (Ex-Post)",
      `${formatIdNumber(realInterestRate, 2)}%`,
      curated.inflation.period,
      "Hitung Otomatis (BI-Rate - IHK)",
      "DERIVED",
    ],
    [
      "Pertumbuhan Kredit (YoY)",
      `${formatIdNumber(curated.creditGrowthYoY.value, 2)}%`,
      curated.creditGrowthYoY.period,
      `${curated.creditGrowthYoY.source} (${shortenUrl(curated.creditGrowthYoY.sourceUrl)})`,
      statusOfCurated(curated.creditGrowthYoY.verificationStatus),
    ],
    [
      "NPL Gross Perbankan",
      `${formatIdNumber(curated.nplGross.value, 2)}%`,
      curated.nplGross.period,
      `${curated.nplGross.source} (${shortenUrl(curated.nplGross.sourceUrl)})`,
      statusOfCurated(curated.nplGross.verificationStatus),
    ],
    [
      "Yield SBN 10 Tahun",
      `${formatIdNumber(dailySbn10y.value, 2)}%`,
      dailySbn10y.period,
      `${dailySbn10y.sourceLabel} (${shortenUrl(dailySbn10y.sourceUrl)})`,
      sbn10yAutoGrounded ? "AUTO-GROUNDED" : "FALLBACK",
    ],
    [
      "IHSG (BEI)",
      `${formatIdNumber(dailyIhsg.value, 1)}`,
      dailyIhsg.period,
      `BEI ^JKSE (${shortenUrl(dailyIhsg.sourceUrl)})`,
      ihsgIsLive ? "LIVE API" : "FALLBACK",
    ],
    [
      "Kurs USD/IDR",
      formatIdCurrency(dailyUsdIdr.value),
      dailyUsdIdr.period,
      `Frankfurter ECB (${shortenUrl(dailyUsdIdr.sourceUrl)})`,
      usdIdrSeries ? "LIVE API" : "FALLBACK",
    ],
    [
      "Cadangan Devisa",
      `USD ${formatIdNumber(curated.fxReserves.valueUsdB, 1)} M (${formatIdNumber(curated.fxReserves.monthsOfImports, 1)} bln)`,
      curated.fxReserves.period,
      `${curated.fxReserves.source} (${shortenUrl(curated.fxReserves.sourceUrl)})`,
      statusOfCurated(curated.fxReserves.verificationStatus),
    ],
    [
      "Neraca Perdagangan",
      `${curated.tradeBalance.valueUsdB >= 0 ? "Surplus" : "Defisit"} USD ${formatIdNumber(Math.abs(curated.tradeBalance.valueUsdB), 2)} M`,
      curated.tradeBalance.period,
      `${curated.tradeBalance.source} (${shortenUrl(curated.tradeBalance.sourceUrl)})`,
      statusOfCurated(curated.tradeBalance.verificationStatus),
    ],
    [
      "Defisit APBN (% PDB)",
      `${formatIdNumber(curated.apbnDeficitPctGdp.value, 2)}%`,
      curated.apbnDeficitPctGdp.period,
      `${curated.apbnDeficitPctGdp.source} (${shortenUrl(curated.apbnDeficitPctGdp.sourceUrl)})`,
      statusOfCurated(curated.apbnDeficitPctGdp.verificationStatus),
    ],
    [
      "Fed Funds Rate (FFR)",
      `${formatIdNumber(curatedFfr.value, 2)}%`,
      curatedFfr.period,
      "FRED DFEDTARU (fred.stlouisfed.org)",
      ffrSeries ? "LIVE API" : "FALLBACK",
    ],
    [
      "US Treasury 10 Tahun",
      `${formatIdNumber(curatedUst10y.value, 2)}%`,
      curatedUst10y.period,
      "FRED DGS10 (fred.stlouisfed.org)",
      ust10ySeries ? "LIVE API" : "FALLBACK",
    ],
    [
      "Spread BI-Rate vs FFR",
      `+${spreadBiFfrBps} bps`,
      curated.biRate.period,
      "Hitung Otomatis (BI-Rate - FFR)",
      "DERIVED",
    ],
    [
      "Spread SBN 10Y vs UST 10Y",
      `+${spreadSbnUstBps} bps`,
      dailySbn10y.period,
      "Hitung Otomatis (SBN 10Y - UST 10Y)",
      "DERIVED",
    ],
    [
      "Indeks Dolar Luas (Broad USD)",
      `${formatIdNumber(dailyDollar.value, 2)}`,
      dailyDollar.period,
      `FRED DTWEXBGS (${shortenUrl(dailyDollar.sourceUrl)})`,
      dollarIsLive ? "LIVE API" : "FALLBACK",
    ],
    [
      "Harga Minyak Brent",
      `USD ${formatIdNumber(dailyBrent.value, 2)}/barel`,
      dailyBrent.period,
      `FRED DCOILBRENTEU (${shortenUrl(dailyBrent.sourceUrl)})`,
      brentSeries ? "LIVE API" : "FALLBACK",
    ],
  ];

  console.log("\n[1] RINGKASAN EKSEKUSI & KUOTA");
  console.log("-----------------------------------------------------------------");
  console.log(`- Mode Output JSON       : ${resolvedMode.toUpperCase()}`);
  console.log(`- Morning Brief Gemini   : ${briefModelUsed}`);
  console.log(`- Kredit Tavily Terpakai : ${tavilyCreditsUsed} kredit (search_depth: basic)`);
  console.log(
    `- Rolling History 12 Bln : ${mergedHistory.length} bulan (${mergedHistory[0]?.isoMonth} s.d. ${mergedHistory[mergedHistory.length - 1]?.isoMonth}) | USD/IDR ${usdIdrLiveMonths}/12 LIVE | FFR ${ffrLiveMonths}/12 LIVE`
  );

  console.log("\n[2] AUDIT TOTAL SELURUH 21 INDIKATOR (public/data/latest-macro.json)");
  console.log("-------------------------------------------------------------------------------------------------------------------------------");
  console.log(
    `${"No".padEnd(3)} | ${"Nama Indikator".padEnd(28)} | ${"Nilai Terkini".padEnd(24)} | ${"Periode".padEnd(18)} | ${"Sumber & URL Singkat".padEnd(36)} | Status`
  );
  console.log("-------------------------------------------------------------------------------------------------------------------------------");
  fullAudit21.forEach(([name, val, period, src, status], idx) => {
    console.log(
      `${String(idx + 1).padEnd(3)} | ${name.padEnd(28)} | ${val.padEnd(24)} | ${period.padEnd(18)} | ${src.slice(0, 36).padEnd(36)} | ${status}`
    );
  });
  console.log("-------------------------------------------------------------------------------------------------------------------------------");

  const fallbackOrKept = gateNotes.filter((n) => n.outcome !== "UPDATED");
  console.log("\n[3] CATATAN ZERO-HALLUCINATION GATE & FALLBACK");
  console.log("-----------------------------------------------------------------");
  if (fallbackOrKept.length === 0) {
    console.log("Seluruh indikator yang diproses Tavily lolos Zero-Hallucination Gate tanpa fallback.");
  } else {
    for (const note of fallbackOrKept) {
      console.log(`- [${note.outcome}] ${note.indicator}: ${note.reason}`);
    }
  }
  console.log("=================================================================\n");
}

main().catch((err) => {
  console.error("[ERROR PIPELINE]", err);
  process.exit(1);
});
