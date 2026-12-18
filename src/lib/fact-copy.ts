import type { MacroData } from "./schema";

/**
 * Normalizes text for client-side search by ignoring letter casing, spaces,
 * hyphens, slashes, and punctuation.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Matches a search query against an indicator's name, pillar, and aliases.
 * Supports both compact normalized matching ("bi rate" -> "birate") and
 * multi-token matching ("the fed" -> matches "the" and "fed").
 */
export function matchesIndicatorQuery(
  query: string,
  fields: { name: string; pillarLabel: string; aliases: string[] }
): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;

  const compactQuery = normalizeSearchText(trimmed);
  if (!compactQuery) return true;

  const haystacks = [fields.name, fields.pillarLabel, ...fields.aliases];
  const compactHaystacks = haystacks.map(normalizeSearchText);

  if (compactHaystacks.some((item) => item.includes(compactQuery))) {
    return true;
  }

  const tokens = trimmed
    .toLowerCase()
    .split(/[\s\-_/]+/)
    .map(normalizeSearchText)
    .filter(Boolean);

  if (tokens.length > 1) {
    const combinedCompact = compactHaystacks.join(" ");
    return tokens.every((token) => combinedCompact.includes(token));
  }

  return false;
}

export interface FactCopyInput {
  name: string;
  displayValue: string;
  period: string;
  changeLabel: string;
  source: string;
  mode: MacroData["meta"]["mode"];
}

/**
 * Dynamically builds a clean, citation-ready Indonesian fact string without em-dashes.
 * Appends [Data Simulasi] or [Mode Arsip] automatically when data is not live.
 */
export function buildIndicatorFactText({
  name,
  displayValue,
  period,
  changeLabel,
  source,
  mode,
}: FactCopyInput): string {
  const baseText = `${name}: ${displayValue} (${period}, ${changeLabel}). Sumber: ${source}.`;
  if (mode === "sample") {
    return `${baseText} [Data Simulasi]`;
  }
  if (mode === "fallback") {
    return `${baseText} [Mode Arsip]`;
  }
  return baseText;
}

/**
 * Copies text to clipboard using navigator.clipboard with a safe textarea fallback
 * for browsers or environments that restrict async clipboard permissions.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
