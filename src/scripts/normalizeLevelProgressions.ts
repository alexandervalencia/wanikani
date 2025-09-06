import fs from "node:fs";
import path from "node:path";

// Define the directories and output file
const sourceDir = path.join(import.meta.dirname ?? "", "../../data/raw/level_progressions");
const outputFile = path.join(
  `${import.meta.dirname ?? ""}/../../data/processed`,
  "level_progressions.json",
);

type LevelProgressions = {
  id: number;
  level: number;
  unlocked_at: string;
};
// Function to extract required fields
function extractFields(
  // deno-lint-ignore no-explicit-any
  data: any[],
): LevelProgressions[] {
  return data.map((item) => ({
    id: item.id,
    level: item.data.level,
    unlocked_at: item.data.unlocked_at,
  }));
}

// Read all JSON files in the assignments directory
fs.readdir(sourceDir, (err, files) => {
  if (err) {
    console.error("Error reading assignments directory:", err);
    return;
  }

  const combinedData: LevelProgressions[] = [];

  files.forEach((file) => {
    if (file.endsWith(".json")) {
      const filePath = path.join(sourceDir, file);
      const fileContent = JSON.parse(fs.readFileSync(filePath, "utf8"));
      combinedData.push(...extractFields(fileContent.data));
    }
  });

  // Ensure output directory exists
  const outputDir = path.dirname(outputFile);
  fs.mkdirSync(outputDir, { recursive: true });

  // Write the combined data to the output file
  fs.writeFileSync(
    outputFile,
    JSON.stringify(combinedData, null, 2),
  );
  console.log("Combined data written to", outputFile);
});
