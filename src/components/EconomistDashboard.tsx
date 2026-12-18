"use client";

import { useEffect, useState } from "react";
import { Activity, GitCompareArrows, Layers, Search } from "lucide-react";
import type { MacroData } from "@/lib/schema";
import { formatIndonesianShortDate } from "@/lib/economics";
import { PulseTab } from "./PulseTab";
import { TransmissionTab } from "./TransmissionTab";
import { FivePillarsTab } from "./FivePillarsTab";
import { QuickSearchModal } from "./QuickSearchModal";
import {
  TapToExplainDrawer,
  type SelectedIndicatorContext,
} from "./TapToExplainDrawer";

type MainTab = "pulse" | "transmisi" | "pilar";

interface EconomistDashboardProps {
  data: MacroData;
}

const NAV_ITEMS: Array<{
  key: MainTab;
  label: string;
  subtitle: string;
  Icon: typeof Activity;
}> = [
  {
    key: "pulse",
    label: "Pulse",
    subtitle: "Detak Harian",
    Icon: Activity,
  },
  {
    key: "transmisi",
    label: "Transmisi",
    subtitle: "Sebab-Akibat",
    Icon: GitCompareArrows,
  },
  {
    key: "pilar",
    label: "5 Pilar",
    subtitle: "Database",
    Icon: Layers,
  },
];

export function EconomistDashboard({ data }: EconomistDashboardProps) {
  const [activeTab, setActiveTab] = useState<MainTab>("pulse");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedIndicator, setSelectedIndicator] =
    useState<SelectedIndicatorContext | null>(null);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSelectedIndicator(null);
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  const handleTabChange = (nextTab: MainTab) => {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const modeBadge =
    data.meta.mode === "sample"
      ? {
          label: "DATA SIMULASI",
          className: "border-[#FDE68A]/90 bg-[#FFFBEB] text-[#B45309]",
        }
      : data.meta.mode === "fallback"
        ? {
            label: "MODE ARSIP",
            className: "border-[#FDE68A]/90 bg-[#FFFBEB] text-[#B45309]",
          }
        : null;

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-24 md:pb-12">
      {/* EDITORIAL TOP HEADER */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-[#FAF9F6]/95 backdrop-blur-xs">
        {/* Classic Editorial Red Top Rule */}
        <div className="h-1 w-full bg-[#E3120B]" />

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-editorial text-xl font-black tracking-tight text-[#111827] sm:text-2xl">
                  Economist Daily
                </h1>
                {modeBadge ? (
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${modeBadge.className}`}
                  >
                    {modeBadge.label}
                  </span>
                ) : null}
              </div>
              <p className="tabular-nums mt-0.5 text-xs text-[#4B5563]">
                Pembaruan: {formatIndonesianShortDate(data.meta.asOfDate)}, {data.meta.displayTime}
              </p>
            </div>

            {/* Right Header Utilities: Quick Search + Desktop Nav */}
            <div className="flex shrink-0 items-center gap-2.5">
              {/* Quick Search Trigger (Minimalist Editorial Icon + Ctrl+K hint on desktop only) */}
              <button
                type="button"
                onClick={() => {
                  setSelectedIndicator(null);
                  setIsSearchOpen(true);
                }}
                aria-label="Buka Pencarian Cepat"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-semibold text-[#374151] transition hover:border-[#9CA3AF] hover:text-[#111827] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E3120B] md:px-3"
              >
                <Search className="h-4 w-4 text-[#111827]" />
                <span className="hidden md:inline">Cari</span>
                <kbd className="hidden rounded border border-[#E5E7EB] bg-[#FAF9F6] px-1.5 py-0.5 font-sans text-[10px] font-medium text-[#6B7280] md:inline-block">
                  Ctrl+K
                </kbd>
              </button>

              {/* DESKTOP TOP NAVIGATION BAR */}
              <nav
                aria-label="Navigasi Utama Desktop"
                className="hidden items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white p-1 md:flex"
              >
                {NAV_ITEMS.map(({ key, label, Icon }) => {
                  const isActive = activeTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleTabChange(key)}
                      className={`relative flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                        isActive
                          ? "bg-[#111827] text-white"
                          : "text-[#4B5563] hover:bg-[#FAF9F6] hover:text-[#111827]"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${isActive ? "text-[#E3120B]" : "text-[#6B7280]"}`} />
                      {label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-6">
        {activeTab === "pulse" ? (
          <PulseTab data={data} onSelectIndicator={setSelectedIndicator} />
        ) : null}

        {activeTab === "transmisi" ? <TransmissionTab data={data} /> : null}

        {activeTab === "pilar" ? (
          <FivePillarsTab data={data} onSelectIndicator={setSelectedIndicator} />
        ) : null}

        {/* Subtle Editorial Footer */}
        <footer className="mt-10 border-t border-[#E5E7EB] pt-4 text-center text-xs text-[#6B7280]">
          Economist Daily | Dasbor Makroekonomi Indonesia &amp; Global
        </footer>
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#E5E7EB] bg-white/95 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3">
          {NAV_ITEMS.map(({ key, label, subtitle, Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleTabChange(key)}
                className={`relative flex flex-col items-center justify-center py-2.5 text-center transition ${
                  isActive ? "text-[#111827]" : "text-[#6B7280]"
                }`}
              >
                {isActive ? (
                  <span className="absolute top-0 right-4 left-4 h-0.5 rounded-full bg-[#E3120B]" />
                ) : null}
                <Icon
                  className={`h-5 w-5 ${isActive ? "text-[#E3120B]" : "text-[#6B7280]"}`}
                />
                <span className="mt-1 text-xs font-bold leading-none">{label}</span>
                <span className="mt-0.5 text-[10px] text-[#6B7280]">{subtitle}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* QUICK SEARCH MODAL */}
      <QuickSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        data={data}
        onSelectIndicator={setSelectedIndicator}
      />

      {/* TAP-TO-EXPLAIN 2-LAYER GLOSSARY DRAWER / MODAL */}
      <TapToExplainDrawer
        selected={selectedIndicator}
        dataMode={data.meta.mode}
        onClose={() => setSelectedIndicator(null)}
      />
    </div>
  );
}
