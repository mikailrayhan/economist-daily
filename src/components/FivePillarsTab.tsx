"use client";

import { useState } from "react";
import { ChevronRight, Sparkles } from "lucide-react";
import type { MacroData, PillarId, SignalType } from "@/lib/schema";
import { PILLAR_META } from "@/data/glossary";
import {
  buildFivePillarIndicators,
  type PillarIndicatorCardData,
} from "@/lib/indicators";
import { getToneClasses } from "@/lib/economics";
import type { SelectedIndicatorContext } from "./TapToExplainDrawer";

interface FivePillarsTabProps {
  data: MacroData;
  onSelectIndicator: (indicator: SelectedIndicatorContext) => void;
}

const PILLAR_ORDER: PillarId[] = ["riil", "moneter", "eksternal", "fiskal", "global"];

function getSignalBadgeClass(signal: SignalType): string {
  switch (signal) {
    case "Leading":
      return "border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]";
    case "Coincident":
      return "border-[#E5E7EB] bg-[#F3F4F6] text-[#374151]";
    case "Lagging":
      return "border-[#E9D5FF] bg-[#FAF5FF] text-[#6B21A8]";
    case "Derived":
      return "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]";
  }
}

function ThresholdMiniBar({
  thresholdBar,
  tone,
}: {
  thresholdBar: NonNullable<PillarIndicatorCardData["thresholdBar"]>;
  tone: PillarIndicatorCardData["tone"];
}) {
  const { currentValue, min, max, thresholdValue, thresholdLabel, targetBand } =
    thresholdBar;
  const clampPct = (val: number) =>
    Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));

  const currentPct = clampPct(currentValue);
  const thresholdPct = clampPct(thresholdValue);

  const markerColor =
    tone === "danger"
      ? "#B91C1C"
      : tone === "warning"
        ? "#B45309"
        : tone === "safe"
          ? "#15803D"
          : "#1E3A8A";

  return (
    <div className="mt-3 rounded-lg border border-[#F3F4F6] bg-[#FAF9F6] px-2.5 py-2">
      <div className="flex items-center justify-between text-[10px] font-semibold text-[#6B7280]">
        <span>Indikator Garis Batas</span>
        <span>{thresholdLabel}</span>
      </div>
      <div className="relative mt-1.5 h-2 w-full rounded-full bg-[#E5E7EB]">
        {targetBand ? (
          <div
            className="absolute top-0 bottom-0 rounded-full bg-[#BBF7D0]"
            style={{
              left: `${clampPct(targetBand.min)}%`,
              width: `${clampPct(targetBand.max) - clampPct(targetBand.min)}%`,
            }}
          />
        ) : (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-[#E3120B]"
            style={{ left: `${thresholdPct}%` }}
          />
        )}
        <div
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-xs"
          style={{ left: `${currentPct}%`, backgroundColor: markerColor }}
        />
      </div>
    </div>
  );
}

function PillarIndicatorCard({
  item,
  onClick,
}: {
  item: PillarIndicatorCardData;
  onClick: () => void;
}) {
  const toneClasses = getToneClasses(item.tone);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition hover:border-[#9CA3AF] hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E3120B]"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span
            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${getSignalBadgeClass(item.signalType)}`}
          >
            {item.signalType}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#6B7280] group-hover:text-[#E3120B]">
            Jelaskan
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </div>

        <h4 className="mt-2 text-sm font-bold text-[#111827]">{item.name}</h4>

        <div className="tabular-nums font-editorial mt-1.5 text-2xl font-bold tracking-tight text-[#111827]">
          {item.displayValue}
        </div>

        <p className="tabular-nums mt-1 text-xs font-medium text-[#4B5563]">
          {item.changeLabel}
        </p>

        {item.statusLabel ? (
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${toneClasses.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${toneClasses.dot}`} />
              {item.statusLabel}
            </span>
          </div>
        ) : null}

        {item.subDetails && item.subDetails.length > 0 ? (
          <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg border border-[#F3F4F6] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px]">
            {item.subDetails.map((sub) => (
              <div key={sub.label}>
                <span className="block text-[#6B7280]">{sub.label}</span>
                <span className="tabular-nums font-bold text-[#111827]">{sub.value}</span>
              </div>
            ))}
          </div>
        ) : null}

        {item.thresholdBar ? (
          <ThresholdMiniBar thresholdBar={item.thresholdBar} tone={item.tone} />
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F3F4F6] pt-2.5 text-[11px] text-[#6B7280]">
        <span className="truncate">{item.source}</span>
        <span className="tabular-nums shrink-0 font-medium text-[#4B5563]">
          {item.period}
        </span>
      </div>
    </button>
  );
}

export function FivePillarsTab({ data, onSelectIndicator }: FivePillarsTabProps) {
  const [selectedPillar, setSelectedPillar] = useState<PillarId | "all">("all");
  const allIndicators = buildFivePillarIndicators(data);

  const pillarsToRender =
    selectedPillar === "all" ? PILLAR_ORDER : [selectedPillar];

  return (
    <div className="space-y-5">
      {/* Header & Quick Filter */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold tracking-[0.14em] text-[#E3120B] uppercase">
              Database Makro Holistik
            </span>
            <h2 className="font-editorial mt-1 text-lg font-bold text-[#111827] sm:text-xl">
              5 Pilar Ekonomi Indonesia &amp; Global
            </h2>
            <p className="mt-1 text-xs text-[#4B5563]">
              Ketuk kartu indikator mana pun untuk membuka glosarium 2 lapis (Rangkuman Singkat dan Rangkuman Detail).
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1 text-[11px] font-semibold text-[#374151]">
            <Sparkles className="h-3.5 w-3.5 text-[#E3120B]" />
            {allIndicators.length} Indikator Inti
          </span>
        </div>

        {/* Pillar Filter Pills */}
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedPillar("all")}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              selectedPillar === "all"
                ? "border-[#111827] bg-[#111827] text-white"
                : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#9CA3AF]"
            }`}
          >
            Semua ({allIndicators.length})
          </button>
          {PILLAR_ORDER.map((pillarId) => {
            const count = allIndicators.filter((i) => i.pillar === pillarId).length;
            const isActive = selectedPillar === pillarId;
            return (
              <button
                key={pillarId}
                type="button"
                onClick={() => setSelectedPillar(pillarId)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? "border-[#111827] bg-[#111827] text-white"
                    : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#9CA3AF]"
                }`}
              >
                {PILLAR_META[pillarId].shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Signal Legend */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#F3F4F6] pt-3 text-[11px] text-[#4B5563]">
          <span className="font-semibold text-[#111827]">Sifat Sinyal:</span>
          <span>
            <strong className="text-[#1E40AF]">Leading</strong> (pendahulu)
          </span>
          <span>
            <strong className="text-[#374151]">Coincident</strong> (sejalan)
          </span>
          <span>
            <strong className="text-[#6B21A8]">Lagging</strong> (konfirmasi)
          </span>
          <span>
            <strong className="text-[#92400E]">Derived</strong> (hitung otomatis)
          </span>
        </div>
      </section>

      {/* Pillar Sections */}
      {pillarsToRender.map((pillarId) => {
        const meta = PILLAR_META[pillarId];
        const items = allIndicators.filter((i) => i.pillar === pillarId);

        return (
          <section key={pillarId} aria-label={meta.label} className="space-y-3">
            <div className="border-l-4 border-[#E3120B] pl-3">
              <h3 className="font-editorial text-base font-bold text-[#111827]">
                {meta.label}
              </h3>
              <p className="text-xs text-[#4B5563]">{meta.description}</p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <PillarIndicatorCard
                  key={item.id}
                  item={item}
                  onClick={() =>
                    onSelectIndicator({
                      glossaryId: item.glossaryId,
                      displayValue: item.displayValue,
                      previousDisplayValue: item.previousDisplayValue,
                      changeLabel: item.changeLabel,
                      period: item.period,
                      source: item.source,
                      tone: item.tone,
                      statusLabel: item.statusLabel,
                      thresholdSummary: item.thresholdSummary,
                      subDetails: item.subDetails,
                    })
                  }
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
