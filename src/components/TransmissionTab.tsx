"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MacroData } from "@/lib/schema";
import {
  enrichMonthlyHistory,
  evaluateApbnDeficitTone,
  formatIdCurrency,
  formatIdNumber,
  getToneClasses,
  MACRO_THRESHOLDS,
} from "@/lib/economics";

interface TransmissionTabProps {
  data: MacroData;
}

type PanelKey = "moneter" | "harga" | "eksternal";

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  formatter: (value: number, dataKey?: string) => string;
}

function EditorialTooltip({ active, payload, label, formatter }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-[#D1D5DB] bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur-[2px]">
      <div className="mb-1 border-b border-[#F3F4F6] pb-1 font-bold text-[#111827]">
        {label}
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey ?? entry.name)}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-[#4B5563]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "#111827" }}
              />
              {entry.name}
            </span>
            <span className="tabular-nums font-bold text-[#111827]">
              {typeof entry.value === "number"
                ? formatter(entry.value, entry.dataKey)
                : String(entry.value ?? "")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ChartBlockProps {
  title: string;
  subtitle: string;
  legendItems: Array<{ label: string; color: string; dashed?: boolean }>;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

function StackedChartBlock({
  title,
  subtitle,
  legendItems,
  badge,
  children,
}: ChartBlockProps) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-editorial text-sm font-bold text-[#111827] sm:text-base">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#4B5563]">{subtitle}</p>
        </div>
        {badge}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-[#4B5563]">
        {legendItems.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            {item.dashed ? (
              <span
                className="inline-block w-4 border-t-2 border-dashed"
                style={{ borderColor: item.color }}
              />
            ) : (
              <span
                className="inline-block h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: item.color }}
              />
            )}
            {item.label}
          </span>
        ))}
      </div>

      <div className="mt-3 h-52 w-full sm:h-56">{children}</div>
    </div>
  );
}

const PANEL_TABS: Array<{ key: PanelKey; label: string }> = [
  {
    key: "moneter",
    label: "1. Transmisi Moneter",
  },
  {
    key: "harga",
    label: "2. Daya Beli & Harga",
  },
  {
    key: "eksternal",
    label: "3. Eksternal & Fiskal",
  },
];

export function TransmissionTab({ data }: TransmissionTabProps) {
  const [activePanel, setActivePanel] = useState<PanelKey>("moneter");
  const series = enrichMonthlyHistory(data.monthlyHistory);
  const latestPoint = series[series.length - 1];
  const apbnEval = evaluateApbnDeficitTone(latestPoint.apbnDeficitPctGdp);
  const apbnToneClasses = getToneClasses(apbnEval.tone);

  const usdIdrValues = series.map((p) => p.usdIdrEndMonth);
  const usdIdrMin = Math.floor((Math.min(...usdIdrValues) - 200) / 100) * 100;
  const usdIdrMax = Math.ceil((Math.max(...usdIdrValues) + 200) / 100) * 100;

  const rateValues = series.flatMap((p) => [p.biRate, p.ffr]);
  const rateMin = Math.max(0, Math.floor(Math.min(...rateValues) - 0.5));
  const rateMax = Math.ceil(Math.max(...rateValues) + 0.5);

  const fxValues = series.map((p) => p.fxReservesUsdB);
  const fxMin = Math.floor(Math.min(...fxValues) - 3);
  const fxMax = Math.ceil(Math.max(...fxValues) + 3);

  const creditMax = Math.max(
    14,
    Math.ceil(Math.max(...series.map((p) => Math.max(p.creditGrowthYoY, p.realInterestRate))) + 1)
  );
  const inflMax = Math.max(
    5.5,
    Math.ceil(
      Math.max(
        ...series.map((p) =>
          Math.max(p.inflationHeadlineYoY, p.inflationCoreYoY, p.inflationVolatileYoY)
        )
      ) + 0.5
    )
  );
  const pmiMin = Math.min(47.5, Math.floor(Math.min(...series.map((p) => p.pmi)) - 1));
  const pmiMax = Math.max(54, Math.ceil(Math.max(...series.map((p) => p.pmi)) + 1));
  const ikkMin = Math.min(95, Math.floor(Math.min(...series.map((p) => p.ikk)) - 3));
  const ikkMax = Math.max(132, Math.ceil(Math.max(...series.map((p) => p.ikk)) + 3));

  const commonXAxisProps = {
    dataKey: "month" as const,
    tick: { fontSize: 11, fill: "#4B5563" },
    tickLine: false,
    axisLine: { stroke: "#E5E7EB" },
    interval: "preserveStartEnd" as const,
  };

  return (
    <div className="space-y-5">
      {/* Intro & Sub-tab Switcher */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-[11px] font-bold tracking-[0.14em] text-[#E3120B] uppercase">
              The Transmission Engine (12 Bulan)
            </span>
            <h2 className="font-editorial mt-1 text-lg font-bold text-[#111827] sm:text-xl">
              Grafik Bertumpuk Tersinkronisasi
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
              Setiap indikator dengan satuan berbeda dipisahkan pada grafik vertikal tersendiri agar bebas distorsi skala. Sentuh atau arahkan kursor pada satu bulan untuk membandingkan seluruh grafik secara serentak.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Panel Analisis Transmisi"
          className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1"
        >
          {PANEL_TABS.map((panel) => {
            const isActive = panel.key === activePanel;
            return (
              <button
                key={panel.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActivePanel(panel.key)}
                className={`shrink-0 rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                  isActive
                    ? "border-[#111827] bg-[#111827] text-white"
                    : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#9CA3AF] hover:bg-white"
                }`}
              >
                {panel.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* PANEL 1: TRANSMISI MONETER */}
      {activePanel === "moneter" ? (
        <div className="space-y-4">
          <StackedChartBlock
            title="Suku Bunga Kebijakan: Fed Funds Rate vs BI-Rate (%)"
            subtitle="Satu skala persen yang sama untuk membaca ruang selisih bunga (spread kebijakan)."
            legendItems={[
              { label: "BI-Rate (%)", color: "#1E3A8A" },
              { label: "Fed Funds Rate (%)", color: "#6B7280" },
            ]}
            badge={
              <span className="tabular-nums rounded-full border border-[#BFDBFE] bg-[#EFF4FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A8A]">
                Spread Terkini: +{latestPoint.spreadBiFfrBps} bps
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={series}
                syncId="panel-moneter"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[rateMin, rateMax]}
                  tickFormatter={(v: number) => `${formatIdNumber(v, 1)}%`}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={
                    <EditorialTooltip formatter={(val) => `${formatIdNumber(val, 2)}%`} />
                  }
                />
                <Line
                  type="stepAfter"
                  dataKey="biRate"
                  name="BI-Rate"
                  stroke="#1E3A8A"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#1E3A8A" }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="stepAfter"
                  dataKey="ffr"
                  name="Fed Funds Rate"
                  stroke="#6B7280"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={{ r: 2.5, fill: "#6B7280" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </StackedChartBlock>

          <StackedChartBlock
            title="Jalur Transmisi Kredit: Pertumbuhan Kredit YoY & Suku Bunga Riil Ex-Post (%)"
            subtitle="Mengamati jeda transmisi penurunan bunga kebijakan terhadap kredit dan tingkat suku bunga riil."
            legendItems={[
              { label: "Pertumbuhan Kredit YoY (%)", color: "#15803D" },
              { label: "Suku Bunga Riil Ex-Post (%)", color: "#E3120B" },
            ]}
            badge={
              <span className="tabular-nums rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-bold text-[#374151]">
                Bunga Riil: {formatIdNumber(latestPoint.realInterestRate, 2)}%
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={series}
                syncId="panel-moneter"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[0, creditMax]}
                  tickFormatter={(v: number) => `${formatIdNumber(v, 0)}%`}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={
                    <EditorialTooltip formatter={(val) => `${formatIdNumber(val, 2)}%`} />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="creditGrowthYoY"
                  name="Kredit YoY"
                  stroke="#15803D"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#15803D" }}
                />
                <Line
                  type="monotone"
                  dataKey="realInterestRate"
                  name="Suku Bunga Riil"
                  stroke="#E3120B"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#E3120B" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </StackedChartBlock>
        </div>
      ) : null}

      {/* PANEL 2: DAYA BELI & HARGA (3 SEPARATE STACKED CHARTS: INFLASI, IKK, PMI) */}
      {activePanel === "harga" ? (
        <div className="space-y-4">
          <StackedChartBlock
            title="Inflasi IHK, Inflasi Inti & Volatile Food (% YoY)"
            subtitle="Area arsir hijau menandai koridor sasaran inflasi Bank Indonesia di 1,5% sampai 3,5%."
            legendItems={[
              { label: "Inflasi IHK", color: "#111827" },
              { label: "Inflasi Inti", color: "#1E3A8A" },
              { label: "Volatile Food", color: "#B45309" },
              { label: "Sasaran BI (1,5% sampai 3,5%)", color: "#15803D", dashed: true },
            ]}
            badge={
              <span className="tabular-nums rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                IHK Terkini: {formatIdNumber(latestPoint.inflationHeadlineYoY, 2)}%
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={series}
                syncId="panel-harga"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[0, inflMax]}
                  tickFormatter={(v: number) => `${formatIdNumber(v, 1)}%`}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceArea
                  y1={MACRO_THRESHOLDS.INFLATION_MIN}
                  y2={MACRO_THRESHOLDS.INFLATION_MAX}
                  fill="#DCFCE7"
                  fillOpacity={0.55}
                />
                <ReferenceLine
                  y={MACRO_THRESHOLDS.INFLATION_MAX}
                  stroke="#15803D"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                />
                <ReferenceLine
                  y={MACRO_THRESHOLDS.INFLATION_MIN}
                  stroke="#15803D"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                />
                <Tooltip
                  content={
                    <EditorialTooltip formatter={(val) => `${formatIdNumber(val, 2)}%`} />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="inflationHeadlineYoY"
                  name="Inflasi IHK"
                  stroke="#111827"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#111827" }}
                />
                <Line
                  type="monotone"
                  dataKey="inflationCoreYoY"
                  name="Inflasi Inti"
                  stroke="#1E3A8A"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="inflationVolatileYoY"
                  name="Volatile Food"
                  stroke="#B45309"
                  strokeWidth={1.75}
                  strokeDasharray="4 3"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </StackedChartBlock>

          {/* Chart 2 (Dedicated Y-axis for IKK with Threshold 100) */}
          <StackedChartBlock
            title="Indeks Keyakinan Konsumen (IKK)"
            subtitle="Dipisahkan pada sumbu Y tersendiri agar skala optimisme rumah tangga (batas 100) terbaca presisi."
            legendItems={[
              { label: "IKK (Bank Indonesia)", color: "#1E3A8A" },
              { label: "Batas Zona Optimis (100)", color: "#15803D", dashed: true },
            ]}
            badge={
              <span className="tabular-nums rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                IKK Terkini: {formatIdNumber(latestPoint.ikk, 1)} (Optimis)
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={series}
                syncId="panel-harga"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[ikkMin, ikkMax]}
                  tickFormatter={(v: number) => formatIdNumber(v, 0)}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine
                  y={MACRO_THRESHOLDS.IKK_OPTIMISM}
                  stroke="#15803D"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                  label={{
                    value: "Batas Optimis 100",
                    position: "insideBottomRight",
                    fill: "#15803D",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={
                    <EditorialTooltip formatter={(val) => `${formatIdNumber(val, 1)} poin`} />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="ikk"
                  name="IKK"
                  stroke="#1E3A8A"
                  strokeWidth={2.5}
                  fill="#DBEAFE"
                  fillOpacity={0.45}
                  dot={{ r: 3, fill: "#1E3A8A" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </StackedChartBlock>

          {/* Chart 3 (Dedicated Y-axis for PMI with Threshold 50) */}
          <StackedChartBlock
            title="PMI Manufaktur Indonesia"
            subtitle="Dipisahkan dari IKK dengan garis batas ekspansi 50,0 (di atas 50 ekspansi, di bawah 50 kontraksi)."
            legendItems={[
              { label: "PMI Manufaktur", color: "#111827" },
              { label: "Garis Batas Ekspansi (50,0)", color: "#E3120B", dashed: true },
            ]}
            badge={
              <span className="tabular-nums rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                PMI Terkini: {formatIdNumber(latestPoint.pmi, 1)} (Ekspansi)
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={series}
                syncId="panel-harga"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[pmiMin, pmiMax]}
                  tickFormatter={(v: number) => formatIdNumber(v, 0)}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceArea y1={pmiMin} y2={50} fill="#FEE2E2" fillOpacity={0.35} />
                <ReferenceLine
                  y={MACRO_THRESHOLDS.PMI_EXPANSION}
                  stroke="#E3120B"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  label={{
                    value: "Batas Ekspansi 50",
                    position: "insideTopRight",
                    fill: "#B91C1C",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={
                    <EditorialTooltip formatter={(val) => `${formatIdNumber(val, 1)} poin`} />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="pmi"
                  name="PMI Manufaktur"
                  stroke="#111827"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#111827" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </StackedChartBlock>
        </div>
      ) : null}

      {/* PANEL 3: EKSTERNAL & FISKAL (4 SEPARATE STACKED CHARTS) */}
      {activePanel === "eksternal" ? (
        <div className="space-y-4">
          {/* Chart 1: Cadangan Devisa */}
          <StackedChartBlock
            title="Cadangan Devisa (USD Miliar)"
            subtitle="Bantalan valuta asing Bank Indonesia untuk menjaga stabilitas Rupiah dan pembayaran impor."
            legendItems={[{ label: "Cadangan Devisa (USD Miliar)", color: "#1E3A8A" }]}
            badge={
              <span className="tabular-nums rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                USD {formatIdNumber(latestPoint.fxReservesUsdB, 1)} M
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={series}
                syncId="panel-eksternal"
                margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[fxMin, fxMax]}
                  tickFormatter={(v: number) => `${formatIdNumber(v, 0)}`}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={
                    <EditorialTooltip
                      formatter={(val) => `USD ${formatIdNumber(val, 1)} Miliar`}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="fxReservesUsdB"
                  name="Cadangan Devisa"
                  stroke="#1E3A8A"
                  strokeWidth={2.5}
                  fill="#DBEAFE"
                  fillOpacity={0.4}
                  dot={{ r: 2.5, fill: "#1E3A8A" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </StackedChartBlock>

          {/* Chart 2: Neraca Perdagangan */}
          <StackedChartBlock
            title="Neraca Perdagangan Bulanan (USD Miliar)"
            subtitle="Surplus perdagangan menjaga suplai devisa domestik dan meredam tekanan eksternal."
            legendItems={[{ label: "Surplus Neraca Dagang (USD Miliar)", color: "#15803D" }]}
            badge={
              <span className="tabular-nums rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                Surplus USD {formatIdNumber(latestPoint.tradeBalanceUsdB, 2)} M
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={series}
                syncId="panel-eksternal"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[0, 4.5]}
                  tickFormatter={(v: number) => `${formatIdNumber(v, 1)}`}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine y={0} stroke="#9CA3AF" />
                <Tooltip
                  content={
                    <EditorialTooltip
                      formatter={(val) => `USD ${formatIdNumber(val, 2)} Miliar`}
                    />
                  }
                />
                <Bar
                  dataKey="tradeBalanceUsdB"
                  name="Neraca Perdagangan"
                  fill="#15803D"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </StackedChartBlock>

          {/* Chart 3: Kurs USD/IDR (Dedicated Rupiah Scale) */}
          <StackedChartBlock
            title="Kurs USD/IDR Akhir Bulan (Rupiah per 1 USD)"
            subtitle="Sumbu Y khusus Rupiah: garis naik berarti Rupiah melemah, garis turun berarti Rupiah menguat."
            legendItems={[{ label: "Kurs USD/IDR (Akhir Bulan)", color: "#B45309" }]}
            badge={
              <span className="tabular-nums rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                Terkini: {formatIdCurrency(latestPoint.usdIdrEndMonth)}
              </span>
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={series}
                syncId="panel-eksternal"
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis {...commonXAxisProps} />
                <YAxis
                  domain={[usdIdrMin, usdIdrMax]}
                  tickFormatter={(v: number) => `${formatIdNumber(v, 0)}`}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={
                    <EditorialTooltip formatter={(val) => formatIdCurrency(val)} />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="usdIdrEndMonth"
                  name="Kurs USD/IDR"
                  stroke="#B45309"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#B45309" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </StackedChartBlock>

          {/* Chart 4: Dedicated Sub-Chart for Defisit APBN (% PDB) with 3% Legal Limit */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-editorial text-sm font-bold text-[#111827] sm:text-base">
                  Defisit APBN Kumulatif (% PDB) vs Batas Undang-Undang 3,0%
                </h3>
                <p className="mt-0.5 text-xs text-[#4B5563]">
                  Dipisahkan dari grafik kurs agar jarak defisit terhadap batas legal 3,0% PDB dapat diawasi secara akurat.
                </p>
              </div>
              <span
                className={`tabular-nums inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${apbnToneClasses.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${apbnToneClasses.dot}`} />
                {formatIdNumber(latestPoint.apbnDeficitPctGdp, 2)}% PDB ({apbnEval.statusLabel})
              </span>
            </div>

            {/* Compact Fiscal Safety Gauge */}
            <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#4B5563]">
                <span>Meteran Ruang Fiskal (0% sampai Batas UU 3,0% PDB)</span>
                <span className="tabular-nums font-bold text-[#111827]">
                  Sisa ruang: {formatIdNumber(Math.max(0, 3.0 - latestPoint.apbnDeficitPctGdp), 2)} poin % PDB
                </span>
              </div>
              <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, (latestPoint.apbnDeficitPctGdp / 3.5) * 100)}%`,
                    backgroundColor:
                      apbnEval.tone === "danger"
                        ? "#B91C1C"
                        : apbnEval.tone === "warning"
                          ? "#B45309"
                          : "#15803D",
                  }}
                />
                {/* 3.0% UU Marker */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#E3120B]"
                  style={{ left: `${(3.0 / 3.5) * 100}%` }}
                  title="Batas UU 3,0% PDB"
                />
              </div>
              <div className="tabular-nums mt-1 flex justify-between text-[10px] text-[#6B7280]">
                <span>0,0%</span>
                <span>Aman (&lt;= 2,5%)</span>
                <span className="font-bold text-[#B91C1C]">Batas UU 3,0%</span>
                <span>3,5%</span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-[#4B5563]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#B45309]" />
                Defisit APBN (% PDB)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 border-t-2 border-dashed border-[#B45309]" />
                Zona Waspada (2,5%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 border-t-2 border-dashed border-[#E3120B]" />
                Batas UU Keuangan Negara (3,0%)
              </span>
            </div>

            <div className="mt-3 h-52 w-full sm:h-56">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={series}
                  syncId="panel-eksternal"
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                  <XAxis {...commonXAxisProps} />
                  <YAxis
                    domain={[0, 3.5]}
                    tickFormatter={(v: number) => `${formatIdNumber(v, 1)}%`}
                    tick={{ fontSize: 11, fill: "#4B5563" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <ReferenceArea y1={3.0} y2={3.5} fill="#FEE2E2" fillOpacity={0.5} />
                  <ReferenceLine
                    y={MACRO_THRESHOLDS.APBN_SAFE_MAX}
                    stroke="#B45309"
                    strokeDasharray="3 3"
                    strokeOpacity={0.8}
                  />
                  <ReferenceLine
                    y={MACRO_THRESHOLDS.APBN_LEGAL_LIMIT}
                    stroke="#E3120B"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    label={{
                      value: "Batas UU 3,0% PDB",
                      position: "insideTopRight",
                      fill: "#B91C1C",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                  <Tooltip
                    content={
                      <EditorialTooltip
                        formatter={(val) => `${formatIdNumber(val, 2)}% PDB`}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="apbnDeficitPctGdp"
                    name="Defisit APBN"
                    stroke="#B45309"
                    strokeWidth={2.5}
                    fill="#FEF3C7"
                    fillOpacity={0.55}
                    dot={{ r: 3, fill: "#B45309" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
