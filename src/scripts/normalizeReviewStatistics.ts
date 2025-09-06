import { fetchAllData } from "../utils/index.ts";
import type { ReviewStatistic } from "../types.ts";

const fs = await import("node:fs");

async function main() {
  console.log("Fetching review statistics...");
  
  const reviewStats = await fetchAllData<ReviewStatistic>(
    "https://api.wanikani.com/v2/review_statistics"
  );

  console.log(`Fetched ${reviewStats.length} review statistics`);

  const today = new Date().toISOString().split("T")[0];
  const rawDir = "data/raw/review_statistics";
  
  if (!fs.existsSync(rawDir)) {
    fs.mkdirSync(rawDir, { recursive: true });
  }

  const rawFilePath = `${rawDir}/${today}.json`;
  fs.writeFileSync(rawFilePath, JSON.stringify(reviewStats, null, 2));

  const processedFilePath = "data/processed/review_statistics.json";
  fs.writeFileSync(processedFilePath, JSON.stringify(reviewStats, null, 2));

  console.log(`Saved raw data to ${rawFilePath}`);
  console.log(`Saved processed data to ${processedFilePath}`);
}

if (import.meta.main) {
  main().catch(console.error);
}