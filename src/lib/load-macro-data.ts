import fs from "node:fs";
import path from "node:path";
import { macroDataSchema, type MacroData } from "./schema";

/**
 * Reads static public/data/latest-macro.json directly on the server during SSG/SSR
 * so the dashboard renders immediately without client-side fetch flicker.
 */
export function loadMacroData(): MacroData {
  const filePath = path.join(process.cwd(), "public", "data", "latest-macro.json");
  const rawContent = fs.readFileSync(filePath, "utf8");
  const parsedJson: unknown = JSON.parse(rawContent);
  return macroDataSchema.parse(parsedJson);
}
