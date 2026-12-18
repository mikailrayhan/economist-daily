import { loadMacroData } from "@/lib/load-macro-data";
import { EconomistDashboard } from "@/components/EconomistDashboard";

export default function HomePage() {
  const macroData = loadMacroData();
  return <EconomistDashboard data={macroData} />;
}
