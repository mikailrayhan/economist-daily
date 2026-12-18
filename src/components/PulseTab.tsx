"use client";

import { CalendarClock, ChevronRight, ExternalLink, Info } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import type { MacroData, SemanticTone } from "@/lib/schema";
import {
  evaluateUsdIdrDirection,
  evaluateYieldDirection,
  formatIdCurrency,
  formatIdNumber,
  formatIndonesianShortDate,
  formatSignedNumber,
  formatSignedPercent,
  getDerivedSnapshot,
  getReleaseCountdown,
  getToneClasses,
} from "@/lib/economics";
import { PILLAR_META } from "@/data/glossary";
import type { SelectedIndicatorContext } from "./TapToExplainDrawer";

interface PulseTabProps {
  data: MacroData;
  onSelectIndicator: (indicator: SelectedIndicatorContext) => void;
}

function getStrokeColor(tone: SemanticTone): string {
  switch (tone) {
    case "safe":
      return "#15803D";
    case "warning":
      return "#B45309";
    case "danger":
      return "#B91C1C";
    case "policy":
      return "#1E3A8A";
    default:
      return "#374151";
  }
}

interface SparklineCardProps {
  title: string;
  primaryValue: string;
  changeText: string;
  directionBadge: string;
  tone: SemanticTone;
  sparklineTone: SemanticTone;
  sourceLabel: string;
  sparklineData: Array<{ date: string; value: number }>;
  footerNote?: string;
  highlightSubMetric?: {
    label: string;
    value: string;
    caption: string;
  };
  onClick: () => void;
}

function DailySparklineCard({
  title,
  primaryValue,
  changeText,
  directionBadge,
  tone,
  sparklineTone,
  sourceLabel,
  sparklineData,
  footerNote,
  highlightSubMetric,
  onClick,
}: SparklineCardProps) {
  const toneClasses = getToneClasses(tone);
  const strokeColor = getStrokeColor(sparklineTone);
  const values = sparklineData.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const pad = (maxVal - minVal) * 0.15 || 1;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition hover:border-[#9CA3AF] hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E3120B]"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-bold tracking-wide text-[#4B5563] uppercase">
            {title}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#6B7280] group-hover:text-[#E3120B]">
            Penjelasan
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <div className="tabular-nums font-editorial text-2xl font-bold tracking-tight text-[#111827]">
              {primaryValue}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${toneClasses.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${toneClasses.dot}`} />
                {directionBadge}
              </span>
              <span className="tabular-nums text-xs font-medium text-[#4B5563]">
                {changeText}
              </span>
            </div>
          </div>

          <div className="h-12 w-24 shrink-0 sm:w-28" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={sparklineData} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
                <YAxis domain={[minVal - pad, maxVal + pad]} hide />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={strokeColor}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {highlightSubMetric ? (
          <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#4B5563]">
                {highlightSubMetric.label}
              </span>
              <span className="tabular-nums text-sm font-bold text-[#1E3A8A]">
                {highlightSubMetric.value}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#6B7280]">{highlightSubMetric.caption}</p>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#F3F4F6] pt-2.5 text-[11px] text-[#6B7280]">
        <span className="truncate">{sourceLabel}</span>
        <span className="shrink-0 font-medium text-[#9CA3AF]">
          {footerNote ?? "Tren 30 hari"}
        </span>
      </div>
    </button>
  );
}

export function PulseTab({ data, onSelectIndicator }: PulseTabProps) {
  const { morningBrief, dailyPulse, releaseRadar, meta } = data;
  const derived = getDerivedSnapshot(data);

  const usdEval = evaluateUsdIdrDirection(
    dailyPulse.usdIdr.value,
    dailyPulse.usdIdr.previousValue
  );
  const sbnEval = evaluateYieldDirection(
    dailyPulse.sbn10y.value,
    dailyPulse.sbn10y.previousValue
  );

  const dxyDiff = dailyPulse.dxy.value - dailyPulse.dxy.previousValue;
  const dxyTone: SemanticTone = dxyDiff > 0 ? "warning" : "safe";

  const brentDiff = dailyPulse.brent.value - dailyPulse.brent.previousValue;
  const brentTone: SemanticTone = dailyPulse.brent.value <= 85 ? "safe" : "warning";

  const ihsgDiff = dailyPulse.ihsg.value - dailyPulse.ihsg.previousValue;
  const ihsgDiffPct = (ihsgDiff / dailyPulse.ihsg.previousValue) * 100;
  const ihsgTone: SemanticTone = ihsgDiff >= 0 ? "safe" : "warning";

  // 30-day sparkline trend tones (independent from 1-day delta so monthly trend reads clearly)
  const get30dDelta = (pts: Array<{ date: string; value: number }>) =>
    pts.length >= 2 ? pts[pts.length - 1].value - pts[0].value : 0;

  const usd30dDelta = get30dDelta(dailyPulse.usdIdr.sparkline30d);
  const usd30dTone: SemanticTone =
    Math.abs(usd30dDelta) < 1 ? "neutral" : usd30dDelta > 0 ? "warning" : "safe";
  const usd30dFooter =
    Math.abs(usd30dDelta) < 1
      ? "Tren 30h: Stabil"
      : usd30dDelta > 0
        ? "Tren 30h: Rupiah Melemah"
        : "Tren 30h: Rupiah Menguat";

  const sbn30dDelta = get30dDelta(dailyPulse.sbn10y.sparkline30d);
  const sbn30dTone: SemanticTone =
    Math.abs(sbn30dDelta) < 0.01 ? "neutral" : sbn30dDelta > 0 ? "warning" : "safe";
  const sbn30dFooter =
    Math.abs(sbn30dDelta) < 0.01
      ? "Tren 30h: Stabil"
      : sbn30dDelta > 0
        ? "Tren 30h: Yield Naik"
        : "Tren 30h: Yield Turun";

  const dxy30dDelta = get30dDelta(dailyPulse.dxy.sparkline30d);
  const dxy30dTone: SemanticTone =
    Math.abs(dxy30dDelta) < 0.05 ? "neutral" : dxy30dDelta > 0 ? "warning" : "safe";
  const dxy30dFooter =
    Math.abs(dxy30dDelta) < 0.05
      ? "Tren 30h: Stabil"
      : dxy30dDelta > 0
        ? "Tren 30h: Dolar Menguat"
        : "Tren 30h: Dolar Melemah";

  const brent30dDelta = get30dDelta(dailyPulse.brent.sparkline30d);
  const brent30dTone: SemanticTone =
    dailyPulse.brent.value > 85 || brent30dDelta > 0.5
      ? "warning"
      : brent30dDelta < -0.5
        ? "safe"
        : "neutral";
  const brent30dFooter =
    brent30dDelta > 0.5
      ? "Tren 30h: Minyak Naik"
      : brent30dDelta < -0.5
        ? "Tren 30h: Minyak Turun"
        : "Tren 30h: Stabil";

  const ihsg30dDelta = get30dDelta(dailyPulse.ihsg.sparkline30d);
  const ihsg30dTone: SemanticTone =
    Math.abs(ihsg30dDelta) < 5 ? "neutral" : ihsg30dDelta > 0 ? "safe" : "warning";
  const ihsg30dFooter =
    Math.abs(ihsg30dDelta) < 5
      ? "Tren 30h: Stabil"
      : ihsg30dDelta > 0
        ? "Tren 30h: Menguat"
        : "Tren 30h: Tertekan";

  const statusList = [
    morningBrief.statuses.monetaryStance,
    morningBrief.statuses.externalPressure,
    morningBrief.statuses.inflationZone,
  ];

  return (
    <div className="space-y-6">
      {/* 1. MORNING MACRO BRIEF */}
      <section
        aria-label="Morning Macro Brief"
        className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.04)]"
      >
        <div className="h-1 w-full bg-[#E3120B]" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-[0.14em] text-[#E3120B] uppercase">
              Morning Macro Brief
            </span>
            <span className="text-xs text-[#6B7280]">Ringkasan Kausal 60 Detik</span>
          </div>

          <h2 className="font-editorial mt-2 text-lg leading-snug font-bold text-[#111827] sm:text-xl">
            {morningBrief.headline}
          </h2>

          {/* 3 Status Badges */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {statusList.map((st) => {
              const cls = getToneClasses(st.tone);
              return (
                <div
                  key={st.label}
                  className="rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5"
                >
                  <div className="text-[11px] font-semibold tracking-wide text-[#6B7280] uppercase">
                    {st.label}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${cls.dot}`} />
                    <span className={`text-xs font-bold ${cls.text}`}>{st.value}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 1 Causal Synthesis Paragraph */}
          <p className="mt-4 text-sm leading-relaxed text-[#374151] sm:text-[15px] sm:leading-7">
            {morningBrief.summary}
          </p>

          {/* Official Source Links */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F3F4F6] pt-3.5">
            <span className="text-[11px] font-semibold text-[#6B7280]">Sumber resmi:</span>
            {morningBrief.sources.map((src) => (
              <a
                key={src.name}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#374151] transition hover:border-[#9CA3AF] hover:text-[#111827]"
              >
                {src.name}
                <ExternalLink className="h-3 w-3 text-[#6B7280]" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 2. 5 DAILY MACRO PULSE SPARKLINE CARDS */}
      <section aria-label="Detak Jantung Harian">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-editorial text-base font-bold text-[#111827] sm:text-lg">
              Detak Jantung Pasar Harian
            </h2>
            <p className="text-xs text-[#4B5563]">
              Ketuk kartu mana pun untuk membaca Rangkuman Singkat dan Rangkuman Detail.
            </p>
          </div>
          <span className="hidden items-center gap-1 text-xs text-[#6B7280] sm:inline-flex">
            <Info className="h-3.5 w-3.5" />
            Sparkline 30 hari
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {/* Card 1: USD/IDR */}
          <DailySparklineCard
            title="Kurs USD/IDR"
            primaryValue={formatIdCurrency(dailyPulse.usdIdr.value)}
            changeText={`Harian: ${usdEval.deltaText}`}
            directionBadge={usdEval.directionLabel}
            tone={usdEval.tone}
            sparklineTone={usd30dTone}
            sourceLabel={dailyPulse.usdIdr.sourceLabel}
            sparklineData={dailyPulse.usdIdr.sparkline30d}
            footerNote={usd30dFooter}
            onClick={() =>
              onSelectIndicator({
                glossaryId: "usd_idr",
                displayValue: formatIdCurrency(dailyPulse.usdIdr.value),
                previousDisplayValue: formatIdCurrency(dailyPulse.usdIdr.previousValue),
                changeLabel: `${usdEval.deltaText} (${usdEval.directionLabel})`,
                period: dailyPulse.usdIdr.period,
                source: dailyPulse.usdIdr.sourceLabel,
                tone: usdEval.tone,
                statusLabel: usdEval.directionLabel,
              })
            }
          />

          {/* Card 2: Yield SBN 10Y + Spread vs UST 10Y */}
          <DailySparklineCard
            title="Yield SBN 10Y"
            primaryValue={`${formatIdNumber(dailyPulse.sbn10y.value, 2)}%`}
            changeText={`Harian: ${sbnEval.deltaText}`}
            directionBadge={sbnEval.directionLabel}
            tone={sbnEval.tone}
            sparklineTone={sbn30dTone}
            sourceLabel={dailyPulse.sbn10y.sourceLabel}
            sparklineData={dailyPulse.sbn10y.sparkline30d}
            footerNote={sbn30dFooter}
            highlightSubMetric={{
              label: "Spread SBN vs UST 10Y",
              value: `+${derived.spreadSbnUstBps} bps`,
              caption: `UST 10Y di ${formatIdNumber(dailyPulse.sbn10y.ust10yValue, 2)}% (barometer risiko capital outflow)`,
            }}
            onClick={() =>
              onSelectIndicator({
                glossaryId: "yield_sbn_10y",
                displayValue: `${formatIdNumber(dailyPulse.sbn10y.value, 2)}%`,
                previousDisplayValue: `${formatIdNumber(dailyPulse.sbn10y.previousValue, 2)}%`,
                changeLabel: `${sbnEval.deltaText} (${sbnEval.directionLabel})`,
                period: dailyPulse.sbn10y.period,
                source: dailyPulse.sbn10y.sourceLabel,
                tone: sbnEval.tone,
                statusLabel: sbnEval.directionLabel,
                subDetails: [
                  {
                    label: "US Treasury 10Y",
                    value: `${formatIdNumber(dailyPulse.sbn10y.ust10yValue, 2)}%`,
                  },
                  {
                    label: "Spread SBN vs UST 10Y",
                    value: `+${derived.spreadSbnUstBps} bps`,
                  },
                ],
              })
            }
          />

          {/* Card 3: Indeks Dolar Global (Broad USD / DXY) */}
          <DailySparklineCard
            title={
              dailyPulse.dxy.sourceLabel.includes("Broad USD")
                ? "Indeks Dolar Luas AS (Broad USD)"
                : "Indeks Dolar Global (DXY)"
            }
            primaryValue={formatIdNumber(dailyPulse.dxy.value, 2)}
            changeText={`Harian: ${formatSignedNumber(dxyDiff, 2)} poin`}
            directionBadge={dxyDiff > 0 ? "Dolar Menguat" : "Dolar Melemah"}
            tone={dxyTone}
            sparklineTone={dxy30dTone}
            sourceLabel={dailyPulse.dxy.sourceLabel}
            sparklineData={dailyPulse.dxy.sparkline30d}
            footerNote={dxy30dFooter}
            onClick={() =>
              onSelectIndicator({
                glossaryId: "dxy",
                displayValue: `${formatIdNumber(dailyPulse.dxy.value, 2)} poin`,
                previousDisplayValue: `${formatIdNumber(dailyPulse.dxy.previousValue, 2)} poin`,
                changeLabel: `${formatSignedNumber(dxyDiff, 2)} poin (${dxyDiff > 0 ? "Dolar Menguat" : "Dolar Melemah"})`,
                period: dailyPulse.dxy.period,
                source: dailyPulse.dxy.sourceLabel,
                tone: dxyTone,
                statusLabel: dxyDiff > 0 ? "Tekanan Dolar Global Naik" : "Tekanan Dolar Global Mereda",
              })
            }
          />

          {/* Card 4: Harga Minyak Brent */}
          <DailySparklineCard
            title="Harga Minyak Brent"
            primaryValue={`USD ${formatIdNumber(dailyPulse.brent.value, 2)}`}
            changeText={`Harian: ${formatSignedNumber(brentDiff, 2)} /barel`}
            directionBadge={
              dailyPulse.brent.value <= 85 ? "Beban Subsidi Terkendali" : "Waspada Subsidi APBN"
            }
            tone={brentTone}
            sparklineTone={brent30dTone}
            sourceLabel={dailyPulse.brent.sourceLabel}
            sparklineData={dailyPulse.brent.sparkline30d}
            footerNote={brent30dFooter}
            onClick={() =>
              onSelectIndicator({
                glossaryId: "brent",
                displayValue: `USD ${formatIdNumber(dailyPulse.brent.value, 2)}/barel`,
                previousDisplayValue: `USD ${formatIdNumber(dailyPulse.brent.previousValue, 2)}/barel`,
                changeLabel: `${formatSignedNumber(brentDiff, 2)} USD/barel`,
                period: dailyPulse.brent.period,
                source: dailyPulse.brent.sourceLabel,
                tone: brentTone,
                statusLabel:
                  dailyPulse.brent.value <= 85 ? "Tekanan Energi Terkendali" : "Waspada Subsidi Energi",
                thresholdSummary: "Acuan kewaspadaan beban subsidi energi APBN di atas USD 85/barel",
              })
            }
          />

          {/* Card 5: IHSG */}
          <DailySparklineCard
            title="IHSG (Pasar Domestik)"
            primaryValue={formatIdNumber(dailyPulse.ihsg.value, 1)}
            changeText={`Harian: ${formatSignedPercent(ihsgDiffPct, 2)}`}
            directionBadge={ihsgDiff >= 0 ? "Sentimen Menguat" : "Sentimen Tertekan"}
            tone={ihsgTone}
            sparklineTone={ihsg30dTone}
            sourceLabel={dailyPulse.ihsg.sourceLabel}
            sparklineData={dailyPulse.ihsg.sparkline30d}
            footerNote={ihsg30dFooter}
            onClick={() =>
              onSelectIndicator({
                glossaryId: "ihsg",
                displayValue: `${formatIdNumber(dailyPulse.ihsg.value, 1)} poin`,
                previousDisplayValue: `${formatIdNumber(dailyPulse.ihsg.previousValue, 1)} poin`,
                changeLabel: `${formatSignedNumber(ihsgDiff, 1)} poin (${formatSignedPercent(ihsgDiffPct, 2)})`,
                period: dailyPulse.ihsg.period,
                source: dailyPulse.ihsg.sourceLabel,
                tone: ihsgTone,
                statusLabel: ihsgDiff >= 0 ? "Sentimen Domestik Menguat" : "Sentimen Domestik Tertekan",
              })
            }
          />
        </div>
      </section>

      {/* 3. RELEASE RADAR */}
      <section
        aria-label="Release Radar"
        className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#E3120B]" />
            <div>
              <h2 className="font-editorial text-base font-bold text-[#111827] sm:text-lg">
                Release Radar (4 Agenda Terdekat)
              </h2>
              <p className="text-xs text-[#4B5563]">
                Hitung mundur jadwal rilis resmi data makro utama Indonesia &amp; global.
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#4B5563]">
            Acuan: {meta.displayDate}
          </span>
        </div>

        <div className="mt-3 divide-y divide-[#F3F4F6]">
          {releaseRadar.slice(0, 4).map((item) => {
            const countdown = getReleaseCountdown(item.releaseDate, meta.asOfDate);
            const pillarLabel = PILLAR_META[item.pillar].shortLabel;

            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`tabular-nums mt-0.5 inline-flex min-w-[68px] shrink-0 items-center justify-center rounded-md border px-2 py-1 text-xs font-bold ${
                      countdown.isUrgent
                        ? "border-[#FECACA] bg-[#FEF2F2] text-[#E3120B]"
                        : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151]"
                    }`}
                  >
                    {countdown.badge}
                  </span>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#111827]">{item.title}</h3>
                      <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                        {pillarLabel}
                      </span>
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs text-[#6B7280]">
                      {formatIndonesianShortDate(item.releaseDate)} | {item.institution}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#F3F4F6] bg-[#FAF9F6] px-3 py-2 text-xs sm:min-w-[260px]">
                  <div>
                    <div className="text-[10px] font-semibold text-[#6B7280] uppercase">
                      Aktual Lalu
                    </div>
                    <div className="tabular-nums mt-0.5 font-bold text-[#111827]">
                      {item.previousActual}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-[#6B7280] uppercase">
                      Ekspektasi
                    </div>
                    <div className="tabular-nums mt-0.5 font-bold text-[#1E3A8A]">
                      {item.consensus}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
