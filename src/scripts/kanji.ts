import { writeCSV } from "jsr:@vslinko/csv";
import type { Kanji } from "../types.ts";

// Function to convert hiragana to katakana
function hiraganaToKatakana(text: string): string {
  return text.replace(/[ぁ-ゖ]/g, (match) => {
    const code = match.charCodeAt(0);
    return String.fromCharCode(code + 0x60);
  });
}

// Function to get the most recent kanji JSON file
async function getMostRecentKanjiData(): Promise<{ id: number; data: Kanji }[]> {
  const kanjiDir = new URL("../../data/raw/kanji", import.meta.url).pathname;
  const files = [];
  
  for await (const dirEntry of Deno.readDir(kanjiDir)) {
    if (dirEntry.isFile && dirEntry.name.endsWith('.json')) {
      files.push(dirEntry.name);
    }
  }
  
  // Sort files by date (assuming YYYY-MM-DD format)
  files.sort((a, b) => b.localeCompare(a));
  
  if (files.length === 0) {
    throw new Error('No kanji JSON files found');
  }
  
  const mostRecentFile = files[0];
  console.log(`Using most recent kanji file: ${mostRecentFile}`);
  
  const filePath = `${kanjiDir}/${mostRecentFile}`;
  const fileContent = await Deno.readTextFile(filePath);
  const jsonData = JSON.parse(fileContent);
  
  return jsonData.data;
}

const kanjiData = await getMostRecentKanjiData();
const kanji = kanjiData.sort(
  (a: { id: number; data: Kanji }, b: { id: number; data: Kanji }) => a.data.level - b.data.level || a.id - b.id
);

type KanjiData = typeof kanji[0]["data"];
type Reading = KanjiData["readings"][0];

// Ensure output directory exists
const outputDir = new URL("../../output", import.meta.url).pathname;
await Deno.mkdir(outputDir, { recursive: true });

const outputFile = new URL("../../output/kanji.csv", import.meta.url).pathname;
const file = await Deno.open(outputFile, {
  write: true,
  create: true,
  truncate: true,
});

const sortByPrimary = (_a: Reading, b: Reading) => b.primary ? 1 : -1;

const headers = [
  "word",
  "onyomi",
  "kunyomi",
  "meaning",
  "other meanings",
  "WK Level",
];
const rowData = kanji.map((k: { id: number; data: Kanji }) => [
  k.data.characters,
  k.data.readings.filter((r) => r.type === "onyomi").sort(sortByPrimary).map((
    r,
  ) => hiraganaToKatakana(r.reading)).join(", "),
  k.data.readings.filter((r) => r.type === "kunyomi").sort(sortByPrimary).map((
    r,
  ) => r.reading).join(", "),
  k.data.meanings.filter((m) => m.primary).map((m) => m.meaning)[0],
  k.data.meanings.filter((m) => !m.primary).map((m) => m.meaning).join(", "),
  k.data.level.toString(),
]);

const csvContent: string[][] = [
  headers,
  ...rowData,
];

await writeCSV(file, csvContent);
