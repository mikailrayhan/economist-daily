import type { MacroData, PillarId, SemanticTone, SignalType } from "./schema";
import {
  evaluateApbnDeficitTone,
  evaluateIkkTone,
  evaluateInflationTone,
  evaluateNplTone,
  evaluatePmiTone,
  evaluateUsdIdrDirection,
  evaluateYieldDirection,
  formatIdCurrency,
  formatIdNumber,
  formatPolicyRateChange,
  formatSignedNumber,
  formatSignedPercent,
  getDerivedSnapshot,
  MACRO_THRESHOLDS,
} from "./economics";

export interface PillarIndicatorCardData {
  id: string;
  glossaryId: string;
  name: string;
  pillar: PillarId;
  signalType: SignalType;
  displayValue: string;
  previousDisplayValue: string;
  changeLabel: string;
  tone: SemanticTone;
  statusLabel?: string;
  period: string;
  source: string;
  thresholdSummary?: string;
  subDetails?: Array<{ label: string; value: string }>;
  thresholdBar?: {
    currentValue: number;
    min: number;
    max: number;
    thresholdValue: number;
    thresholdLabel: string;
    targetBand?: { min: number; max: number };
  };
}

export function buildFivePillarIndicators(data: MacroData): PillarIndicatorCardData[] {
  const c = data.curatedIndicators;
  const d = data.dailyPulse;
  const derived = getDerivedSnapshot(data);

  const pmiEval = evaluatePmiTone(c.pmi.value);
  const ikkEval = evaluateIkkTone(c.ikk.value);
  const inflEval = evaluateInflationTone(c.inflation.headlineYoY);
  const nplEval = evaluateNplTone(c.nplGross.value);
  const sbnEval = evaluateYieldDirection(d.sbn10y.value, d.sbn10y.previousValue);
  const usdEval = evaluateUsdIdrDirection(d.usdIdr.value, d.usdIdr.previousValue);
  const apbnEval = evaluateApbnDeficitTone(c.apbnDeficitPctGdp.value);
  const ustEval = evaluateYieldDirection(c.ust10y.value, c.ust10y.previousValue);

  const ihsgDiffPct = ((d.ihsg.value - d.ihsg.previousValue) / d.ihsg.previousValue) * 100;
  const dxyDiff = d.dxy.value - d.dxy.previousValue;
  const brentDiff = d.brent.value - d.brent.previousValue;
  const realRateDiff = derived.realInterestRate - derived.previousRealInterestRate;
  const spreadBiFfrDiff = derived.spreadBiFfrBps - derived.previousSpreadBiFfrBps;
  const spreadSbnUstDiff = derived.spreadSbnUstBps - derived.previousSpreadSbnUstBps;

  return [
    // PILAR 1: SEKTOR RIIL
    {
      id: "pdb_yoy",
      glossaryId: "pdb_yoy",
      name: "Pertumbuhan PDB (YoY)",
      pillar: "riil",
      signalType: "Lagging",
      displayValue: `${formatIdNumber(c.pdbYoY.value, 2)}%`,
      previousDisplayValue: `${formatIdNumber(c.pdbYoY.previousValue, 2)}%`,
      changeLabel: `${formatSignedNumber(c.pdbYoY.value - c.pdbYoY.previousValue, 2)} poin % vs periode lalu`,
      tone: c.pdbYoY.value >= 5.0 ? "safe" : "warning",
      statusLabel: c.pdbYoY.value >= 5.0 ? "Tumbuh Solid (>= 5%)" : "Di Bawah 5%",
      period: c.pdbYoY.period,
      source: c.pdbYoY.source,
      thresholdSummary: "Acuan pertumbuhan solid domestik >= 5,0% YoY",
    },
    {
      id: "pmi_manufaktur",
      glossaryId: "pmi_manufaktur",
      name: "PMI Manufaktur",
      pillar: "riil",
      signalType: "Leading",
      displayValue: `${formatIdNumber(c.pmi.value, 1)} poin`,
      previousDisplayValue: `${formatIdNumber(c.pmi.previousValue, 1)} poin`,
      changeLabel: `${formatSignedNumber(c.pmi.value - c.pmi.previousValue, 1)} poin vs bulan lalu`,
      tone: pmiEval.tone,
      statusLabel: pmiEval.statusLabel,
      period: c.pmi.period,
      source: c.pmi.source,
      thresholdSummary: `Batas ekspansi ${formatIdNumber(MACRO_THRESHOLDS.PMI_EXPANSION, 1)} (>= 50 ekspansi, < 50 kontraksi)`,
      thresholdBar: {
        currentValue: c.pmi.value,
        min: 44,
        max: 56,
        thresholdValue: MACRO_THRESHOLDS.PMI_EXPANSION,
        thresholdLabel: "Batas Ekspansi 50,0",
      },
    },
    {
      id: "ikk",
      glossaryId: "ikk",
      name: "Indeks Keyakinan Konsumen (IKK)",
      pillar: "riil",
      signalType: "Leading",
      displayValue: `${formatIdNumber(c.ikk.value, 1)} poin`,
      previousDisplayValue: `${formatIdNumber(c.ikk.previousValue, 1)} poin`,
      changeLabel: `${formatSignedNumber(c.ikk.value - c.ikk.previousValue, 1)} poin vs bulan lalu`,
      tone: ikkEval.tone,
      statusLabel: ikkEval.statusLabel,
      period: c.ikk.period,
      source: c.ikk.source,
      thresholdSummary: `Batas zona optimis ${formatIdNumber(MACRO_THRESHOLDS.IKK_OPTIMISM, 1)} (>= 100 optimis, < 100 pesimis)`,
      thresholdBar: {
        currentValue: c.ikk.value,
        min: 80,
        max: 140,
        thresholdValue: MACRO_THRESHOLDS.IKK_OPTIMISM,
        thresholdLabel: "Batas Optimis 100,0",
      },
    },
    {
      id: "ipr_yoy",
      glossaryId: "ipr_yoy",
      name: "Indeks Penjualan Riil (IPR YoY)",
      pillar: "riil",
      signalType: "Leading",
      displayValue: `${formatIdNumber(c.iprYoY.value, 1)}%`,
      previousDisplayValue: `${formatIdNumber(c.iprYoY.previousValue, 1)}%`,
      changeLabel: `${formatSignedNumber(c.iprYoY.value - c.iprYoY.previousValue, 1)} poin % vs bulan lalu`,
      tone: c.iprYoY.value > 0 ? "safe" : "warning",
      statusLabel: c.iprYoY.value > 0 ? "Belanja Ritel Tumbuh" : "Belanja Ritel Terkontraksi",
      period: c.iprYoY.period,
      source: c.iprYoY.source,
    },

    // PILAR 2: MONETER & PERBANKAN
    {
      id: "bi_rate",
      glossaryId: "bi_rate",
      name: "BI-Rate",
      pillar: "moneter",
      signalType: "Leading",
      displayValue: `${formatIdNumber(c.biRate.value, 2)}%`,
      previousDisplayValue: `${formatIdNumber(c.biRate.previousValue, 2)}%`,
      changeLabel: formatPolicyRateChange(c.biRate.value, c.biRate.previousValue),
      tone: "policy",
      statusLabel: "Instrumen Kebijakan (Netral)",
      period: c.biRate.period,
      source: c.biRate.source,
      thresholdSummary: "Instrumen kebijakan moneter (dibaca dalam bps sesuai konteks inflasi & kurs)",
    },
    {
      id: "inflasi_ihk",
      glossaryId: "inflasi_ihk",
      name: "Inflasi IHK (YoY)",
      pillar: "moneter",
      signalType: "Coincident",
      displayValue: `${formatIdNumber(c.inflation.headlineYoY, 2)}%`,
      previousDisplayValue: `${formatIdNumber(c.inflation.previousHeadlineYoY, 2)}%`,
      changeLabel: `${formatSignedNumber(c.inflation.headlineYoY - c.inflation.previousHeadlineYoY, 2)} poin % vs bulan lalu`,
      tone: inflEval.tone,
      statusLabel: inflEval.statusLabel,
      period: c.inflation.period,
      source: c.inflation.source,
      thresholdSummary: `Sasaran BI ${formatIdNumber(MACRO_THRESHOLDS.INFLATION_MIN, 1)}% sampai ${formatIdNumber(MACRO_THRESHOLDS.INFLATION_MAX, 1)}% YoY`,
      subDetails: [
        { label: "Inflasi Inti", value: `${formatIdNumber(c.inflation.coreYoY, 2)}%` },
        { label: "Volatile Food", value: `${formatIdNumber(c.inflation.volatileFoodYoY, 2)}%` },
      ],
      thresholdBar: {
        currentValue: c.inflation.headlineYoY,
        min: 0,
        max: 5,
        thresholdValue: 2.5,
        thresholdLabel: "Sasaran BI 1,5% sampai 3,5%",
        targetBand: {
          min: MACRO_THRESHOLDS.INFLATION_MIN,
          max: MACRO_THRESHOLDS.INFLATION_MAX,
        },
      },
    },
    {
      id: "suku_bunga_riil",
      glossaryId: "suku_bunga_riil",
      name: "Suku Bunga Riil (Ex-Post)",
      pillar: "moneter",
      signalType: "Derived",
      displayValue: `${formatIdNumber(derived.realInterestRate, 2)}%`,
      previousDisplayValue: `${formatIdNumber(derived.previousRealInterestRate, 2)}%`,
      changeLabel: `${formatSignedNumber(realRateDiff, 2)} poin % (BI-Rate dikurangi IHK)`,
      tone: "policy",
      statusLabel: derived.realInterestRate > 0 ? "Positif (Menarik Aset Rupiah)" : "Negatif (Longgar)",
      period: c.inflation.period,
      source: "Hitung Otomatis (BI & BPS)",
      subDetails: [
        { label: "BI-Rate", value: `${formatIdNumber(c.biRate.value, 2)}%` },
        { label: "Inflasi IHK", value: `${formatIdNumber(c.inflation.headlineYoY, 2)}%` },
      ],
    },
    {
      id: "pertumbuhan_kredit",
      glossaryId: "pertumbuhan_kredit",
      name: "Pertumbuhan Kredit (YoY)",
      pillar: "moneter",
      signalType: "Coincident",
      displayValue: `${formatIdNumber(c.creditGrowthYoY.value, 1)}%`,
      previousDisplayValue: `${formatIdNumber(c.creditGrowthYoY.previousValue, 1)}%`,
      changeLabel: `${formatSignedNumber(c.creditGrowthYoY.value - c.creditGrowthYoY.previousValue, 1)} poin % vs bulan lalu`,
      tone: c.creditGrowthYoY.value >= 9.0 ? "safe" : "warning",
      statusLabel: c.creditGrowthYoY.value >= 9.0 ? "Intermediasi Ekspansif" : "Intermediasi Melambat",
      period: c.creditGrowthYoY.period,
      source: c.creditGrowthYoY.source,
    },
    {
      id: "npl_gross",
      glossaryId: "npl_gross",
      name: "NPL Gross Perbankan",
      pillar: "moneter",
      signalType: "Lagging",
      displayValue: `${formatIdNumber(c.nplGross.value, 2)}%`,
      previousDisplayValue: `${formatIdNumber(c.nplGross.previousValue, 2)}%`,
      changeLabel: `${formatSignedNumber(c.nplGross.value - c.nplGross.previousValue, 2)} poin % vs bulan lalu`,
      tone: nplEval.tone,
      statusLabel: nplEval.statusLabel,
      period: c.nplGross.period,
      source: c.nplGross.source,
      thresholdSummary: `Sehat < ${formatIdNumber(MACRO_THRESHOLDS.NPL_SAFE_MAX, 1)}%, ambang batas waspada OJK ${formatIdNumber(MACRO_THRESHOLDS.NPL_OJK_LIMIT, 1)}%`,
      thresholdBar: {
        currentValue: c.nplGross.value,
        min: 0,
        max: 6,
        thresholdValue: MACRO_THRESHOLDS.NPL_OJK_LIMIT,
        thresholdLabel: "Batas Waspada OJK 5,0%",
      },
    },
    {
      id: "yield_sbn_10y",
      glossaryId: "yield_sbn_10y",
      name: "Yield SBN 10 Tahun",
      pillar: "moneter",
      signalType: "Leading",
      displayValue: `${formatIdNumber(d.sbn10y.value, 2)}%`,
      previousDisplayValue: `${formatIdNumber(d.sbn10y.previousValue, 2)}%`,
      changeLabel: `${sbnEval.deltaText} (${sbnEval.directionLabel})`,
      tone: sbnEval.tone,
      statusLabel: sbnEval.directionLabel,
      period: d.sbn10y.period,
      source: d.sbn10y.sourceLabel,
      subDetails: [
        { label: "US Treasury 10Y", value: `${formatIdNumber(d.sbn10y.ust10yValue, 2)}%` },
        { label: "Spread SBN-UST", value: `+${derived.spreadSbnUstBps} bps` },
      ],
    },
    {
      id: "ihsg",
      glossaryId: "ihsg",
      name: "IHSG (Bursa Efek Indonesia)",
      pillar: "moneter",
      signalType: "Leading",
      displayValue: `${formatIdNumber(d.ihsg.value, 1)} poin`,
      previousDisplayValue: `${formatIdNumber(d.ihsg.previousValue, 1)} poin`,
      changeLabel: `${formatSignedPercent(ihsgDiffPct, 2)} vs penutupan lalu`,
      tone: ihsgDiffPct >= 0 ? "safe" : "warning",
      statusLabel: ihsgDiffPct >= 0 ? "Sentimen Domestik Menguat" : "Sentimen Domestik Tertekan",
      period: d.ihsg.period,
      source: d.ihsg.sourceLabel,
    },

    // PILAR 3: SEKTOR EKSTERNAL
    {
      id: "usd_idr",
      glossaryId: "usd_idr",
      name: "Kurs USD/IDR",
      pillar: "eksternal",
      signalType: "Leading",
      displayValue: formatIdCurrency(d.usdIdr.value),
      previousDisplayValue: formatIdCurrency(d.usdIdr.previousValue),
      changeLabel: `${usdEval.deltaText} (${usdEval.directionLabel})`,
      tone: usdEval.tone,
      statusLabel: usdEval.directionLabel,
      period: d.usdIdr.period,
      source: d.usdIdr.sourceLabel,
    },
    {
      id: "cadangan_devisa",
      glossaryId: "cadangan_devisa",
      name: "Cadangan Devisa",
      pillar: "eksternal",
      signalType: "Lagging",
      displayValue: `USD ${formatIdNumber(c.fxReserves.valueUsdB, 1)} M`,
      previousDisplayValue: `USD ${formatIdNumber(c.fxReserves.previousValueUsdB, 1)} M`,
      changeLabel: `${formatSignedNumber(c.fxReserves.valueUsdB - c.fxReserves.previousValueUsdB, 1)} M USD vs bulan lalu`,
      tone: c.fxReserves.monthsOfImports >= 3.0 ? "safe" : "danger",
      statusLabel: `${formatIdNumber(c.fxReserves.monthsOfImports, 1)} Bulan Impor (Standar >= 3)`,
      period: c.fxReserves.period,
      source: c.fxReserves.source,
      thresholdSummary: "Standar kecukupan internasional minimal 3,0 bulan impor",
      subDetails: [
        {
          label: "Kecukupan Impor",
          value: `${formatIdNumber(c.fxReserves.monthsOfImports, 1)} bulan`,
        },
        { label: "Standar Minimal", value: "3,0 bulan impor" },
      ],
    },
    {
      id: "neraca_perdagangan",
      glossaryId: "neraca_perdagangan",
      name: "Neraca Perdagangan",
      pillar: "eksternal",
      signalType: "Coincident",
      displayValue: `${c.tradeBalance.valueUsdB >= 0 ? "Surplus" : "Defisit"} USD ${formatIdNumber(Math.abs(c.tradeBalance.valueUsdB), 2)} M`,
      previousDisplayValue: `${c.tradeBalance.previousValueUsdB >= 0 ? "Surplus" : "Defisit"} USD ${formatIdNumber(Math.abs(c.tradeBalance.previousValueUsdB), 2)} M`,
      changeLabel: `${formatSignedNumber(c.tradeBalance.valueUsdB - c.tradeBalance.previousValueUsdB, 2)} M USD vs bulan lalu`,
      tone: c.tradeBalance.valueUsdB >= 0 ? "safe" : "danger",
      statusLabel: `Surplus ${c.tradeBalance.consecutiveSurplusMonths} Bulan Beruntun`,
      period: c.tradeBalance.period,
      source: c.tradeBalance.source,
    },

    // PILAR 4: SEKTOR FISKAL
    {
      id: "defisit_apbn",
      glossaryId: "defisit_apbn",
      name: "Defisit APBN (% PDB)",
      pillar: "fiskal",
      signalType: "Lagging",
      displayValue: `${formatIdNumber(c.apbnDeficitPctGdp.value, 2)}% PDB`,
      previousDisplayValue: `${formatIdNumber(c.apbnDeficitPctGdp.previousValue, 2)}% PDB`,
      changeLabel: `${formatSignedNumber(c.apbnDeficitPctGdp.value - c.apbnDeficitPctGdp.previousValue, 2)} poin % vs bulan lalu`,
      tone: apbnEval.tone,
      statusLabel: apbnEval.statusLabel,
      period: c.apbnDeficitPctGdp.period,
      source: c.apbnDeficitPctGdp.source,
      thresholdSummary: `Batas UU Keuangan Negara ${formatIdNumber(MACRO_THRESHOLDS.APBN_LEGAL_LIMIT, 1)}% PDB (Zona aman <= ${formatIdNumber(MACRO_THRESHOLDS.APBN_SAFE_MAX, 1)}%)`,
      thresholdBar: {
        currentValue: c.apbnDeficitPctGdp.value,
        min: 0,
        max: 3.5,
        thresholdValue: MACRO_THRESHOLDS.APBN_LEGAL_LIMIT,
        thresholdLabel: "Batas UU 3,0% PDB",
      },
    },

    // PILAR 5: RADAR GLOBAL
    {
      id: "ffr",
      glossaryId: "ffr",
      name: "Fed Funds Rate (FFR)",
      pillar: "global",
      signalType: "Leading",
      displayValue: `${formatIdNumber(c.ffr.value, 2)}%`,
      previousDisplayValue: `${formatIdNumber(c.ffr.previousValue, 2)}%`,
      changeLabel: formatPolicyRateChange(c.ffr.value, c.ffr.previousValue),
      tone: "policy",
      statusLabel: "Instrumen Kebijakan AS (Netral)",
      period: c.ffr.period,
      source: c.ffr.source,
      thresholdSummary: "Instrumen kebijakan The Fed (dibaca dalam bps)",
    },
    {
      id: "ust_10y",
      glossaryId: "ust_10y",
      name: "US Treasury 10 Tahun",
      pillar: "global",
      signalType: "Leading",
      displayValue: `${formatIdNumber(c.ust10y.value, 2)}%`,
      previousDisplayValue: `${formatIdNumber(c.ust10y.previousValue, 2)}%`,
      changeLabel: `${ustEval.deltaText} (${ustEval.directionLabel})`,
      tone: ustEval.tone,
      statusLabel: ustEval.directionLabel,
      period: c.ust10y.period,
      source: c.ust10y.source,
    },
    {
      id: "spread_bi_ffr",
      glossaryId: "spread_bi_ffr",
      name: "Spread BI-Rate vs FFR",
      pillar: "global",
      signalType: "Derived",
      displayValue: `+${derived.spreadBiFfrBps} bps`,
      previousDisplayValue: `+${derived.previousSpreadBiFfrBps} bps`,
      changeLabel: `${spreadBiFfrDiff >= 0 ? "+" : ""}${spreadBiFfrDiff} bps vs periode lalu`,
      tone: derived.spreadBiFfrBps >= 150 ? "safe" : "warning",
      statusLabel: derived.spreadBiFfrBps >= 150 ? "Selisih Bunga Memadai" : "Selisih Bunga Menipis",
      period: c.biRate.period,
      source: "Hitung Otomatis (BI & The Fed)",
      subDetails: [
        { label: "BI-Rate", value: `${formatIdNumber(c.biRate.value, 2)}%` },
        { label: "Fed Funds Rate", value: `${formatIdNumber(c.ffr.value, 2)}%` },
      ],
    },
    {
      id: "spread_sbn_ust",
      glossaryId: "spread_sbn_ust",
      name: "Spread SBN 10Y vs UST 10Y",
      pillar: "global",
      signalType: "Derived",
      displayValue: `+${derived.spreadSbnUstBps} bps`,
      previousDisplayValue: `+${derived.previousSpreadSbnUstBps} bps`,
      changeLabel: `${spreadSbnUstDiff >= 0 ? "+" : ""}${spreadSbnUstDiff} bps vs penutupan lalu`,
      tone: derived.spreadSbnUstBps >= 200 ? "safe" : "warning",
      statusLabel: derived.spreadSbnUstBps >= 200 ? "Premi Risiko Menjaga Arus Modal" : "Waspada Risiko Capital Outflow",
      period: d.sbn10y.period,
      source: "Hitung Otomatis (SBN & US Treasury)",
      subDetails: [
        { label: "Yield SBN 10Y", value: `${formatIdNumber(d.sbn10y.value, 2)}%` },
        { label: "US Treasury 10Y", value: `${formatIdNumber(d.sbn10y.ust10yValue, 2)}%` },
      ],
    },
    {
      id: "dxy",
      glossaryId: "dxy",
      name: d.dxy.sourceLabel.includes("Broad USD")
        ? "Indeks Dolar Luas AS (Broad USD)"
        : "Indeks Dolar Global (DXY)",
      pillar: "global",
      signalType: "Leading",
      displayValue: `${formatIdNumber(d.dxy.value, 2)} poin`,
      previousDisplayValue: `${formatIdNumber(d.dxy.previousValue, 2)} poin`,
      changeLabel: `${formatSignedNumber(dxyDiff, 2)} poin (${dxyDiff > 0 ? "Dolar Menguat" : "Dolar Melemah"})`,
      tone: dxyDiff > 0 ? "warning" : "safe",
      statusLabel: dxyDiff > 0 ? "Tekanan Dolar Global Naik" : "Tekanan Dolar Global Mereda",
      period: d.dxy.period,
      source: d.dxy.sourceLabel,
    },
    {
      id: "brent",
      glossaryId: "brent",
      name: "Harga Minyak Brent",
      pillar: "global",
      signalType: "Leading",
      displayValue: `USD ${formatIdNumber(d.brent.value, 2)}/barel`,
      previousDisplayValue: `USD ${formatIdNumber(d.brent.previousValue, 2)}/barel`,
      changeLabel: `${formatSignedNumber(brentDiff, 2)} USD/barel`,
      tone: d.brent.value <= 85 ? "safe" : "warning",
      statusLabel: d.brent.value <= 85 ? "Tekanan Subsidi Terkendali" : "Waspada Beban Subsidi Energi",
      period: d.brent.period,
      source: d.brent.sourceLabel,
      thresholdSummary: "Acuan kewaspadaan beban subsidi energi APBN di atas USD 85/barel",
    },
  ];
}
