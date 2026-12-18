"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Copy, Search, X } from "lucide-react";
import type { MacroData } from "@/lib/schema";
import { GLOSSARY, PILLAR_META } from "@/data/glossary";
import { buildFivePillarIndicators, type PillarIndicatorCardData } from "@/lib/indicators";
import {
  buildIndicatorFactText,
  copyTextSafely,
  matchesIndicatorQuery,
} from "@/lib/fact-copy";
import type { SelectedIndicatorContext } from "./TapToExplainDrawer";

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: MacroData;
  onSelectIndicator: (indicator: SelectedIndicatorContext) => void;
}

const QUICK_SHORTCUTS = [
  { label: "Cadev", query: "Cadev" },
  { label: "BI-Rate", query: "BI-Rate" },
  { label: "USD/IDR", query: "USD/IDR" },
  { label: "Inflasi", query: "Inflasi" },
  { label: "APBN", query: "APBN" },
];

export function QuickSearchModal({
  isOpen,
  onClose,
  data,
  onSelectIndicator,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const allIndicators = useMemo(() => buildFivePillarIndicators(data), [data]);

  const filteredIndicators = useMemo(() => {
    if (!query.trim()) {
      return allIndicators.slice(0, 6);
    }
    return allIndicators.filter((item) => {
      const glossaryEntry = GLOSSARY[item.glossaryId];
      const pillarLabel = PILLAR_META[item.pillar].label;
      return matchesIndicatorQuery(query, {
        name: item.name,
        pillarLabel,
        aliases: glossaryEntry?.aliases ?? [],
      });
    });
  }, [allIndicators, query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setCopiedId(null);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleCopyFact = async (
    event: React.MouseEvent,
    item: PillarIndicatorCardData
  ) => {
    event.stopPropagation();
    const factText = buildIndicatorFactText({
      name: item.name,
      displayValue: item.displayValue,
      period: item.period,
      changeLabel: item.changeLabel,
      source: item.source,
      mode: data.meta.mode,
    });
    const success = await copyTextSafely(factText);
    if (success) {
      setCopiedId(item.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    }
  };

  const handleOpenDetail = (item: PillarIndicatorCardData) => {
    onClose();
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
    });
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111827]/55 px-3 pt-4 backdrop-blur-[1px] sm:px-4 sm:pt-14"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Cepat Indikator Makro"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Editorial Red Strip */}
        <div className="h-1 w-full shrink-0 bg-[#E3120B]" />

        {/* Search Input Header (min 16px text-base to prevent mobile auto-zoom) */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-[#E5E7EB] px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-[#E3120B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari indikator (misal: cadev, apbn, ffr, kurs)..."
            aria-label="Ketik nama atau alias indikator"
            className="w-full bg-transparent text-base text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          {hasQuery ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Bersihkan pencarian"
              className="rounded-md px-2 py-1 text-xs font-semibold text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              Hapus
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian cepat"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#FAF9F6] text-[#4B5563] transition hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Shortcut Chips (shown before user types anything) */}
        {!hasQuery ? (
          <div className="shrink-0 border-b border-[#F3F4F6] bg-[#FAF9F6] px-4 py-3">
            <div className="mb-2 text-[11px] font-bold tracking-wide text-[#6B7280] uppercase">
              Pintasan Cepat
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_SHORTCUTS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setQuery(chip.query);
                    inputRef.current?.focus();
                  }}
                  className="rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-semibold text-[#111827] transition hover:border-[#E3120B] hover:text-[#E3120B]"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Results List */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 pt-2.5 pb-1 text-[11px] font-bold tracking-wide text-[#6B7280] uppercase">
            {hasQuery
              ? `Hasil Pencarian (${filteredIndicators.length})`
              : "Indikator Utama"}
          </div>

          {filteredIndicators.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[#374151]">
                Indikator &quot;{query}&quot; tidak ditemukan.
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Coba kata kunci lain seperti cadev, bi rate, ffr, apbn, kurs, kredit, atau brent.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F3F4F6] px-2 pb-2">
              {filteredIndicators.map((item) => {
                const isCopied = copiedId === item.id;
                const pillarShort = PILLAR_META[item.pillar].shortLabel;

                return (
                  <li key={item.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenDetail(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenDetail(item);
                        }
                      }}
                      className="flex cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2.5 transition hover:bg-[#FAF9F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E3120B]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#111827]">
                            {item.name}
                          </span>
                          <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                            {pillarShort}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="tabular-nums text-sm font-bold text-[#1E3A8A]">
                            {item.displayValue}
                          </span>
                          <span className="tabular-nums text-[11px] text-[#6B7280]">
                            {item.period} | {item.changeLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleCopyFact(e, item)}
                          aria-label={`Salin fakta ${item.name}`}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            isCopied
                              ? "border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]"
                              : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#9CA3AF] hover:text-[#111827]"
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
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                        <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex shrink-0 items-center justify-between border-t border-[#E5E7EB] bg-[#FAF9F6] px-4 py-2 text-[11px] text-[#6B7280]">
          <span>Ketuk baris untuk detail, atau Salin untuk kutipan cepat.</span>
          <span className="hidden font-semibold sm:inline">Tekan Esc untuk tutup</span>
        </div>
      </div>
    </div>
  );
}
