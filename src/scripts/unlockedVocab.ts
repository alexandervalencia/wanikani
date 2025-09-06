import fs from "node:fs";

import assignments from "../../data/processed/assignments.json" with {
  type: "json",
};
import levelProgressions from "../../data/processed/level_progressions.json" with {
  type: "json",
};
import vocab from "../../data/processed/vocabulary.json" with { type: "json" };
import {
  fetchAllData,
  groupBy,
  isSameDateAndHour,
  kanaOnlyRegex,
  partition,
} from "../utils/index.ts";

type Subject = {
  id: number;
  level: number;
  characters: string;
};
const apiAssignments = await fetchAllData<Subject>(
  "https://api.wanikani.com/v2/assignments",
);

const [unlockedVocab, _lockedVocab] = levelProgressions.reduce(
  ([unlocked, locked], { level, unlocked_at }) => {
    const currentLevelVocab = vocab.filter((subject) =>
      subject.level === level &&
      !kanaOnlyRegex.test(subject.characters)
    ).map((subject) => ({
      ...subject,
      unlocked_at:
        assignments.find((assignment) => assignment.subject_id === subject.id)
          ?.unlocked_at ?? new Date().toISOString(),
    }));
    const [unlockedVocab, lockedVocab] = partition(
      currentLevelVocab,
      (vocab) =>
        isSameDateAndHour(
          vocab.unlocked_at,
          unlocked_at,
        ),
    );

    return [[...unlocked, ...unlockedVocab], [...locked, ...lockedVocab]];
  },
  [[], []] as Array<Subject[]>,
);

const unlockedVocabByLevel = groupBy(unlockedVocab, ({ level }) => level);

// Write unlocked vocab data to a text file
const outputFilePath = new URL("../../output/unlocked_vocab_by_level.txt", import.meta.url).pathname;

// Ensure output directory exists
const outputDir = new URL("../../output", import.meta.url).pathname;
await Deno.mkdir(outputDir, { recursive: true });

const outputStream = fs.createWriteStream(outputFilePath);

Object.entries(unlockedVocabByLevel).forEach(([level, vocabList]) => {
  const totalVocabForLevel = vocab.filter((subject) =>
    subject.level === Number(level)
  );
  outputStream.write(
    `Level ${level}: (${vocabList.length}/${totalVocabForLevel.length})
`,
  );
  vocabList.forEach((vocab) => {
    outputStream.write(`  - ${vocab.characters}\n`);
  });
  outputStream.write("\n");
});

outputStream.end();
console.log(`Unlocked vocab data written to ${outputFilePath}`);
