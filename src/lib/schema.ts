import { z } from "zod";

export const toneSchema = z.enum(["policy", "safe", "warning", "danger", "neutral"]);
export type SemanticTone = z.infer<typeof toneSchema>;

export const signalTypeSchema = z.enum(["Leading", "Coincident", "Lagging", "Derived"]);
export type SignalType = z.infer<typeof signalTypeSchema>;

export const pillarIdSchema = z.enum(["riil", "moneter", "eksternal", "fiskal", "global"]);
export type PillarId = z.infer<typeof pillarIdSchema>;

export const verificationStatusSchema = z.enum(["SIMULATION", "AUTO-GROUNDED"]);
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;

const cacheTrackingFields = {
  periodYYYYMM: z.string().regex(/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/).optional(),
  verificationStatus: verificationStatusSchema.optional(),
  sourceUrl: z.string().url().optional(),
  verifiedAt: z.string().optional(),
};

export const sparklinePointSchema = z.object({
  date: z.string().min(1),
  value: z.number().finite(),
});

export const dailySeriesSchema = z.object({
  value: z.number().finite(),
  previousValue: z.number().finite(),
  unit: z.string().min(1),
  sourceLabel: z.string().min(1),
  period: z.string().min(1),
  sourceUrl: z.string().url().optional(),
  // Flexible minimum (>= 10 points) to accommodate market weekends & US holidays
  sparkline30d: z.array(sparklinePointSchema).min(10),
});

export const releaseEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  institution: z.string().min(1),
  releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pillar: pillarIdSchema,
  previousActual: z.string().min(1),
  consensus: z.string().min(1),
  importance: z.enum(["Tinggi", "Menengah"]),
});

export const officialScheduleSchema = z.array(releaseEventSchema).min(4);

export const monthlyPointSchema = z.object({
  month: z.string().min(1),
  isoMonth: z.string().regex(/^\d{4}-\d{2}$/),
  ffr: z.number().finite().min(0).max(15),
  biRate: z.number().finite().min(1).max(15),
  creditGrowthYoY: z.number().finite().min(-10).max(40),
  inflationHeadlineYoY: z.number().finite().min(-5).max(20),
  inflationCoreYoY: z.number().finite().min(-5).max(20),
  inflationVolatileYoY: z.number().finite().min(-15).max(35),
  ikk: z.number().finite().min(50).max(160),
  pmi: z.number().finite().min(20).max(80),
  fxReservesUsdB: z.number().finite().min(50).max(300),
  tradeBalanceUsdB: z.number().finite().min(-15).max(20),
  usdIdrEndMonth: z.number().finite().min(10000).max(25000),
  apbnDeficitPctGdp: z.number().finite().min(-10).max(10),
});

export const historyMonthlySchema = z.array(monthlyPointSchema).min(6);

export const monthlyCuratedSchema = z.object({
  lastReviewed: z.string().min(1),
  lastMonthlySync: z.string().optional(),
  pdbYoY: z.object({
    value: z.number().finite().min(-15).max(20),
    previousValue: z.number().finite().min(-15).max(20),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  pmi: z.object({
    value: z.number().finite().min(20).max(80),
    previousValue: z.number().finite().min(20).max(80),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  ikk: z.object({
    value: z.number().finite().min(50).max(160),
    previousValue: z.number().finite().min(50).max(160),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  iprYoY: z.object({
    value: z.number().finite().min(-40).max(40),
    previousValue: z.number().finite().min(-40).max(40),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  biRate: z.object({
    value: z.number().finite().min(1).max(15),
    previousValue: z.number().finite().min(1).max(15),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  inflation: z.object({
    headlineYoY: z.number().finite().min(-5).max(20),
    previousHeadlineYoY: z.number().finite().min(-5).max(20),
    coreYoY: z.number().finite().min(-5).max(20),
    volatileFoodYoY: z.number().finite().min(-15).max(35),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  creditGrowthYoY: z.object({
    value: z.number().finite().min(-10).max(40),
    previousValue: z.number().finite().min(-10).max(40),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  nplGross: z.object({
    value: z.number().finite().min(0).max(25),
    previousValue: z.number().finite().min(0).max(25),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  fxReserves: z.object({
    valueUsdB: z.number().finite().min(50).max(300),
    previousValueUsdB: z.number().finite().min(50).max(300),
    monthsOfImports: z.number().finite().min(1).max(20),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  tradeBalance: z.object({
    valueUsdB: z.number().finite().min(-15).max(20),
    previousValueUsdB: z.number().finite().min(-15).max(20),
    consecutiveSurplusMonths: z.number().int().min(0).max(300),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
  apbnDeficitPctGdp: z.object({
    value: z.number().finite().min(-10).max(10),
    previousValue: z.number().finite().min(-10).max(10),
    period: z.string().min(1),
    source: z.string().min(1),
    ...cacheTrackingFields,
  }),
});

export const morningBriefSchema = z.object({
  headline: z.string().min(8),
  statuses: z.object({
    monetaryStance: z.object({
      label: z.string().min(1),
      value: z.string().min(1),
      tone: toneSchema,
    }),
    externalPressure: z.object({
      label: z.string().min(1),
      value: z.string().min(1),
      tone: toneSchema,
    }),
    inflationZone: z.object({
      label: z.string().min(1),
      value: z.string().min(1),
      tone: toneSchema,
    }),
  }),
  summary: z.string().min(40),
  sources: z
    .array(
      z.object({
        name: z.string().min(1),
        url: z.string().url(),
      })
    )
    .min(1),
});

export const macroDataSchema = z.object({
  meta: z.object({
    asOfTimestamp: z.string().min(1),
    asOfDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    displayDate: z.string().min(1),
    displayTime: z.string().min(1),
    mode: z.enum(["sample", "live", "fallback"]),
    version: z.string().min(1),
  }),
  morningBrief: morningBriefSchema,
  dailyPulse: z.object({
    usdIdr: dailySeriesSchema.extend({
      value: z.number().finite().min(10000).max(25000),
      previousValue: z.number().finite().min(10000).max(25000),
    }),
    sbn10y: dailySeriesSchema.extend({
      value: z.number().finite().min(1).max(20),
      previousValue: z.number().finite().min(1).max(20),
      ust10yValue: z.number().finite().min(0).max(15),
      ust10yPreviousValue: z.number().finite().min(0).max(15),
    }),
    dxy: dailySeriesSchema.extend({
      value: z.number().finite().min(60).max(160),
      previousValue: z.number().finite().min(60).max(160),
    }),
    brent: dailySeriesSchema.extend({
      value: z.number().finite().min(15).max(250),
      previousValue: z.number().finite().min(15).max(250),
    }),
    ihsg: dailySeriesSchema.extend({
      value: z.number().finite().min(2000).max(20000),
      previousValue: z.number().finite().min(2000).max(20000),
    }),
  }),
  releaseRadar: z.array(releaseEventSchema).min(1),
  monthlyHistory: historyMonthlySchema,
  curatedIndicators: z.object({
    pdbYoY: monthlyCuratedSchema.shape.pdbYoY,
    pmi: monthlyCuratedSchema.shape.pmi,
    ikk: monthlyCuratedSchema.shape.ikk,
    iprYoY: monthlyCuratedSchema.shape.iprYoY,
    biRate: monthlyCuratedSchema.shape.biRate,
    inflation: monthlyCuratedSchema.shape.inflation,
    creditGrowthYoY: monthlyCuratedSchema.shape.creditGrowthYoY,
    nplGross: monthlyCuratedSchema.shape.nplGross,
    fxReserves: monthlyCuratedSchema.shape.fxReserves,
    tradeBalance: monthlyCuratedSchema.shape.tradeBalance,
    apbnDeficitPctGdp: monthlyCuratedSchema.shape.apbnDeficitPctGdp,
    ffr: z.object({
      value: z.number().finite().min(0).max(15),
      previousValue: z.number().finite().min(0).max(15),
      period: z.string().min(1),
      source: z.string().min(1),
    }),
    ust10y: z.object({
      value: z.number().finite().min(0).max(15),
      previousValue: z.number().finite().min(0).max(15),
      period: z.string().min(1),
      source: z.string().min(1),
    }),
  }),
});

export type MacroData = z.infer<typeof macroDataSchema>;
export type MonthlyPoint = z.infer<typeof monthlyPointSchema>;
export type ReleaseEvent = z.infer<typeof releaseEventSchema>;
export type MonthlyCurated = z.infer<typeof monthlyCuratedSchema>;
export type MorningBrief = z.infer<typeof morningBriefSchema>;
