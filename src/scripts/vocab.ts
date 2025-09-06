import { writeCSV } from "jsr:@vslinko/csv";
import type { Vocab } from "../types.ts";

// Function to get the most recent vocabulary JSON file
async function getMostRecentVocabData(): Promise<Vocab[]> {
  const vocabDir = new URL("../../data/raw/vocabulary", import.meta.url).pathname;
  const files = [];
  
  for await (const dirEntry of Deno.readDir(vocabDir)) {
    if (dirEntry.isFile && dirEntry.name.endsWith('.json')) {
      files.push(dirEntry.name);
    }
  }
  
  // Sort files by date (assuming YYYY-MM-DD format)
  files.sort((a, b) => b.localeCompare(a));
  
  if (files.length === 0) {
    throw new Error('No vocabulary JSON files found');
  }
  
  const mostRecentFile = files[0];
  console.log(`Using most recent vocabulary file: ${mostRecentFile}`);
  
  const filePath = `${vocabDir}/${mostRecentFile}`;
  const fileContent = await Deno.readTextFile(filePath);
  const jsonData = JSON.parse(fileContent);
  
  return jsonData.data;
}

const headers = [
  "word",
  "reading",
  "meaning",
  "other meanings",
  "parts of speech",
  "WK Level",
];

const vocabData = await getMostRecentVocabData();
const vocab = vocabData.sort((a: Vocab, b: Vocab) => a.data.level - b.data.level || a.id - b.id);

const rowData = vocab.map(({ data }: Vocab) => [
  data.characters,
  data.readings[0].reading,
  data.meanings.filter((m) => m.primary).map((m) => m.meaning)[0],
  data.meanings.filter((m) => !m.primary).map((m) => m.meaning).join(", "),
  data.parts_of_speech.join(", "),
  data.level.toString(),
]);

const csvContent = [
  headers,
  ...rowData,
];

// Ensure output directory exists
const outputDir = new URL("../../output", import.meta.url).pathname;
await Deno.mkdir(outputDir, { recursive: true });

const outputFile = new URL("../../output/vocab.csv", import.meta.url).pathname;
const file = await Deno.open(outputFile, {
  write: true,
  create: true,
  truncate: true,
});

await writeCSV(file, csvContent);
