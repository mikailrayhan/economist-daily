"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, BookOpen, Check, Copy, GraduationCap, X } from "lucide-react";
import { GLOSSARY, PILLAR_META } from "@/data/glossary";
import { getToneClasses } from "@/lib/economics";
import { buildIndicatorFactText, copyTextSafely } from "@/lib/fact-copy";
import type { MacroData, SemanticTone } from "@/lib/schema";

export interface SelectedIndicatorContext {
  glossaryId: string;
  displayValue: string;
  previousDisplayValue: string;
  changeLabel: string;
  period: string;
  source: string;
  tone: SemanticTone;
  statusLabel?: string;
  thresholdSummary?: string;
  subDetails?: Array<{ label: string; value: string }>;
}

interface TapToExplainDrawerProps {
  selected: SelectedIndicatorContext | null;
  dataMode: MacroData["meta"]["mode"];
  onClose: () => void;
}

const SIGNAL_DESCRIPTIONS: Record<string, string> = {
  Leading: "Sinyal Pendahulu (bergerak lebih awal sebelum ekonomi riil berubah)",
  Coincident: "Sinyal Sejalan (mencerminkan kondisi ekonomi saat ini)",
  Lagging: "Sinyal Konfirmasi (terlihat setelah perubahan ekonomi terjadi)",
  Derived: "Indikator Turunan (dihitung otomatis dari dua variabel utama)",
};

export function TapToExplainDrawer({
  selected,
  dataMode,
  onClose,
}: TapToExplainDrawerProps) {
  const [isCopied, setIsCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setIsCopied(false);
    if (!selected) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selected, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!selected) return null;

  const entry = GLOSSARY[selected.glossaryId];
  if (!entry) return null;

  const toneClasses = getToneClasses(selected.tone);
  const pillarInfo = PILLAR_META[entry.pillar];
  const resolvedThreshold = selected.thresholdSummary ?? entry.thresholdNote;

  const handleCopyFact = async () => {
    const factText = buildIndicatorFactText({
      name: entry.name,
      displayValue: selected.displayValue,
      period: selected.period,
      changeLabel: selected.changeLabel,
      source: selected.source,
      mode: dataMode,
    });
    const ok = await copyTextSafely(factText);
    if (ok) {
      setIsCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setIsCopied(false);
      }, 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/55 pt-10 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explain-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#E5E7EB] bg-white shadow-2xl sm:max-h-[88vh] sm:max-w-lg sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* PINNED STICKY HEADER (never clips on mobile 390px or during scroll) */}
        <div className="shrink-0 border-b border-[#E5E7EB] bg-white">
          <div className="h-1 w-full bg-[#E3120B]" />

          {/* Mobile Grab Handle with generous top breathing room */}
          <div className="flex justify-center pt-2.5 sm:hidden">
            <div className="h-1 w-10 rounded-full bg-[#D1D5DB]" />
          </div>

          <div className="px-5 pt-3.5 pb-4">
            {/* Top Meta + Actions Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold tracking-wider text-[#4B5563] uppercase">
                  {pillarInfo.label}
                </span>
                <span className="rounded border border-[#E5E7EB] bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-bold text-[#374151] uppercase">
                  {entry.signalType}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyFact}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    isCopied
                      ? "border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]"
                      : "border-[#E5E7EB] bg-[#FAF9F6] text-[#111827] hover:border-[#9CA3AF] hover:bg-[#F3F4F6]"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin Fakta</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup penjelasan"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] transition hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Full-width Indicator Title */}
            <h2
              id="explain-drawer-title"
              className="font-editorial mt-2 text-lg leading-snug font-bold tracking-tight text-[#111827] sm:text-xl"
            >
              {entry.name}
            </h2>

            {/* Pinned Main Figure & Semantic Status Badge */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5">
              <div className="tabular-nums font-editorial text-xl font-bold text-[#111827] sm:text-2xl">
                {selected.displayValue}
              </div>
              {selected.statusLabel ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${toneClasses.badge}`}
                >
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneClasses.dot}`} />
                  {selected.statusLabel}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          {/* Layer 1: RANGKUMAN SINGKAT */}
          <section className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6]/80 p-4">
            <div className="mb-2 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#E3120B]" />
              <h3 className="text-xs font-bold tracking-wider text-[#111827] uppercase">
                Rangkuman Singkat
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-[#374151]">
              {entry.laymanExplanation}
            </p>
          </section>

          {/* Layer 2: RANGKUMAN DETAIL (Dynamic Data Block + Deep Transmission Analysis) */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#1E3A8A]" />
              <h3 className="text-xs font-bold tracking-wider text-[#111827] uppercase">
                Rangkuman Detail
              </h3>
            </div>

            {/* (a) Dynamic Data Detail Block from JSON */}
            <div className="mb-3.5 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#4B5563] uppercase">
                <BarChart3 className="h-3.5 w-3.5 text-[#1E3A8A]" />
                Data Indikator Terkini
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-[11px] font-medium text-[#6B7280]">Nilai Terbaru</dt>
                  <dd className="tabular-nums mt-0.5 font-bold text-[#111827]">
                    {selected.displayValue}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium text-[#6B7280]">Periode Sebelumnya</dt>
                  <dd className="tabular-nums mt-0.5 font-bold text-[#374151]">
                    {selected.previousDisplayValue}
                  </dd>
                </div>

                <div className="col-span-2">
                  <dt className="text-[11px] font-medium text-[#6B7280]">Besaran Perubahan</dt>
                  <dd className="tabular-nums mt-0.5 font-semibold text-[#111827]">
                    {selected.changeLabel}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium text-[#6B7280]">Periode Rilis</dt>
                  <dd className="tabular-nums mt-0.5 font-semibold text-[#111827]">
                    {selected.period}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium text-[#6B7280]">Lembaga Sumber</dt>
                  <dd className="mt-0.5 font-semibold text-[#111827]">{selected.source}</dd>
                </div>

                {selected.subDetails && selected.subDetails.length > 0
                  ? selected.subDetails.map((sub) => (
                      <div key={sub.label}>
                        <dt className="text-[11px] font-medium text-[#6B7280]">{sub.label}</dt>
                        <dd className="tabular-nums mt-0.5 font-bold text-[#1E3A8A]">
                          {sub.value}
                        </dd>
                      </div>
                    ))
                  : null}

                {resolvedThreshold ? (
                  <div className="col-span-2 border-t border-[#E5E7EB] pt-2">
                    <dt className="text-[11px] font-semibold text-[#B45309]">
                      Target / Ambang Batas Resmi
                    </dt>
                    <dd className="tabular-nums mt-0.5 font-medium text-[#111827]">
                      {resolvedThreshold}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {/* (b) Deep Macroeconomic Transmission Explanation */}
            <p className="text-sm leading-relaxed text-[#374151]">
              {entry.economistExplanation}
            </p>
          </section>

          {/* Signal Metadata */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#4B5563]">
            <span className="font-bold text-[#111827]">Sifat Sinyal ({entry.signalType}): </span>
            {SIGNAL_DESCRIPTIONS[entry.signalType]}
          </div>
        </div>

        {/* PINNED FOOTER */}
        <div className="shrink-0 border-t border-[#E5E7EB] bg-white px-5 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#111827] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#374151]"
          >
            Tutup Ringkasan
          </button>
        </div>
      </div>
    </div>
  );
}
