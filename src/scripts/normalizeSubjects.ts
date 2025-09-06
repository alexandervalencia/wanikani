import fs from "node:fs";
import path from "node:path";

const subjects = [
  "kanji",
  "vocabulary",
  // "radicals"
];

type Subject = {
  id: number;
  level: number;
  characters: string;
};
// Function to extract required fields
function extractFields(
  // deno-lint-ignore no-explicit-any
  data: any[],
): Subject[] {
  return data.filter((item) => !item.data.hidden_at).map((item) => ({
    id: item.id,
    level: item.data.level,
    characters: item.data.characters,
  }));
}

subjects.forEach((subject) => {
  // Define the directories and output file
  const sourceDir = path.join(import.meta.dirname ?? "", `../../data/raw/${subject}`);
  const outputFile = path.join(
    `${import.meta.dirname}/../../data/processed`,
    `${subject}.json`,
  );

  // Read all JSON files in the assignments directory
  fs.readdir(sourceDir, (err, files) => {
    if (err) {
      console.error("Error reading assignments directory:", err);
      return;
    }

    const combinedData: Subject[] = [];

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
});
