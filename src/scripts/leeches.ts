import { writeCSV } from "jsr:@vslinko/csv";
import type { ReviewStatistic, Subject } from "../types.ts";
import { fetchAllData } from "../utils/index.ts";

const fs = await import("node:fs");

type LeechCandidate = {
  subject_id: number;
  subject_type: string;
  total_reviews: number;
  accuracy: number;
  meaning_accuracy: number;
  reading_accuracy: number;
  leech_score: number;
};

type LeechWithDetails = LeechCandidate & {
  characters: string;
  primary_reading: string;
  primary_meaning: string;
  other_meanings: string;
  level: number;
};

type ProcessedAssignment = {
  id: number;
  subject_id: number;
  subject_type: string;
  unlocked_at: string;
  burned_at: string | null;
};

type SubjectData = {
  kanji: Map<number, Subject>;
  vocabulary: Map<number, Subject>;
  radical: Map<number, Subject>;
};

function hiraganaToKatakana(text: string): string {
  return text.replace(/[ぁ-ゖ]/g, (match) => {
    const code = match.charCodeAt(0);
    return String.fromCharCode(code + 0x60);
  });
}

async function ensureSubjectData(): Promise<SubjectData> {
  const subjectsPath = "data/processed/subjects.json";

  let allSubjects: Subject[];

  if (!fs.existsSync(subjectsPath)) {
    console.log("Subject data not found. Fetching from API...");

    allSubjects = await fetchAllData<Subject>(
      "https://api.wanikani.com/v2/subjects",
    );

    console.log(`Fetched ${allSubjects.length} subjects from API`);

    const today = new Date().toISOString().split("T")[0];
    const rawDir = "data/raw/subjects";

    if (!fs.existsSync(rawDir)) {
      fs.mkdirSync(rawDir, { recursive: true });
    }

    const rawFilePath = `${rawDir}/${today}.json`;
    fs.writeFileSync(rawFilePath, JSON.stringify(allSubjects, null, 2));

    if (!fs.existsSync("data/processed")) {
      fs.mkdirSync("data/processed", { recursive: true });
    }

    fs.writeFileSync(subjectsPath, JSON.stringify(allSubjects, null, 2));
    console.log(`Saved subjects data`);
  } else {
    allSubjects = JSON.parse(fs.readFileSync(subjectsPath, "utf-8"));
  }

  const kanjiMap = new Map<number, Subject>();
  const vocabMap = new Map<number, Subject>();
  const radicalMap = new Map<number, Subject>();

  for (const subject of allSubjects) {
    if (subject.object === "kanji") {
      kanjiMap.set(subject.id, subject);
    } else if (subject.object === "vocabulary") {
      vocabMap.set(subject.id, subject);
    } else if (subject.object === "radical") {
      radicalMap.set(subject.id, subject);
    }
  }

  return {
    kanji: kanjiMap,
    vocabulary: vocabMap,
    radical: radicalMap,
  };
}

function ensureAssignmentData(): ProcessedAssignment[] {
  const assignmentsPath = "data/processed/assignments.json";

  let assignments: ProcessedAssignment[];

  if (!fs.existsSync(assignmentsPath)) {
    console.log(
      "Assignment data not found. Please run 'deno run --allow-read --allow-write src/scripts/normalizeAssignments.ts' first",
    );
    throw new Error("Processed assignment data not found");
  } else {
    assignments = JSON.parse(fs.readFileSync(assignmentsPath, "utf-8"));
  }

  return assignments;
}

function getBurnedSubjectIds(assignments: ProcessedAssignment[]): Set<number> {
  const burnedIds = new Set<number>();

  for (const assignment of assignments) {
    if (assignment && assignment.burned_at !== null) {
      burnedIds.add(assignment.subject_id);
    }
  }

  return burnedIds;
}

function calculateAccuracy(correct: number, incorrect: number): number {
  const total = correct + incorrect;
  return total === 0 ? 100 : (correct / total) * 100;
}

function calculateLeechScore(stats: ReviewStatistic["data"]): number {
  const totalReviews = stats.meaning_correct + stats.meaning_incorrect +
    stats.reading_correct + stats.reading_incorrect;

  const overallAccuracy = calculateAccuracy(
    stats.meaning_correct + stats.reading_correct,
    stats.meaning_incorrect + stats.reading_incorrect,
  );

  // Leech score factors:
  // - Lower accuracy = higher score
  // - More total reviews = higher score (indicates repeated struggles)
  // - Lower streaks = higher score
  const accuracyPenalty = Math.max(0, 100 - overallAccuracy);
  const volumePenalty = Math.min(50, totalReviews * 0.5);
  const streakPenalty = Math.max(
    0,
    10 - Math.min(stats.meaning_current_streak, stats.reading_current_streak),
  );

  return accuracyPenalty + volumePenalty + streakPenalty;
}

function identifyLeeches(
  reviewStats: ReviewStatistic[],
  excludeBurned = false,
  burnedSubjectIds?: Set<number>,
): LeechCandidate[] {
  const candidates: LeechCandidate[] = [];

  for (const stat of reviewStats) {
    const data = stat.data;

    // Skip if hidden or no review data
    if (data.hidden) continue;

    // Skip if subject is burned and exclusion is enabled
    if (
      excludeBurned && burnedSubjectIds && burnedSubjectIds.has(data.subject_id)
    ) {
      continue;
    }

    const totalReviews = data.meaning_correct + data.meaning_incorrect +
      data.reading_correct + data.reading_incorrect;

    // Only consider items with at least 5 reviews
    if (totalReviews < 5) continue;

    const overallAccuracy = calculateAccuracy(
      data.meaning_correct + data.reading_correct,
      data.meaning_incorrect + data.reading_incorrect,
    );

    const meaningAccuracy = calculateAccuracy(
      data.meaning_correct,
      data.meaning_incorrect,
    );
    const readingAccuracy = calculateAccuracy(
      data.reading_correct,
      data.reading_incorrect,
    );

    const leechScore = calculateLeechScore(data);

    // Consider as leech if accuracy < 80% OR leech score > 30
    if (overallAccuracy < 80 || leechScore > 30) {
      candidates.push({
        subject_id: data.subject_id,
        subject_type: data.subject_type,
        total_reviews: totalReviews,
        accuracy: Math.round(overallAccuracy * 100) / 100,
        meaning_accuracy: Math.round(meaningAccuracy * 100) / 100,
        reading_accuracy: Math.round(readingAccuracy * 100) / 100,
        leech_score: Math.round(leechScore * 100) / 100,
      });
    }
  }

  // Sort by leech score (worst first)
  return candidates.sort((a, b) => b.leech_score - a.leech_score);
}

function enhanceLeechesWithSubjectDetails(
  leeches: LeechCandidate[],
  subjectData: SubjectData,
): LeechWithDetails[] {
  const enhancedLeeches: LeechWithDetails[] = [];

  for (const leech of leeches) {
    let characters = "";
    let primaryReading = "";
    let primaryMeaning = "";
    let otherMeanings = "";
    let level = 0;

    let subject: Subject | undefined;

    if (leech.subject_type === "kanji") {
      subject = subjectData.kanji.get(leech.subject_id);
    } else if (leech.subject_type === "vocabulary") {
      subject = subjectData.vocabulary.get(leech.subject_id);
    } else if (leech.subject_type === "radical") {
      subject = subjectData.radical.get(leech.subject_id);
    }

    if (subject && subject.data) {
      characters = subject.data.characters || `[${leech.subject_type}]`;
      level = subject.data.level;

      // Get primary reading based on subject type
      if (leech.subject_type === "kanji" && subject.data.readings) {
        const onyomiReadings = subject.data.readings.filter((r) =>
          r.type === "onyomi"
        );
        const kunyomiReadings = subject.data.readings.filter((r) =>
          r.type === "kunyomi"
        );

        if (onyomiReadings.length > 0) {
          const primaryOnyomi = onyomiReadings.find((r) => r.primary) ||
            onyomiReadings[0];
          primaryReading = hiraganaToKatakana(primaryOnyomi.reading);
        } else if (kunyomiReadings.length > 0) {
          const primaryKunyomi = kunyomiReadings.find((r) => r.primary) ||
            kunyomiReadings[0];
          primaryReading = primaryKunyomi.reading;
        }
      } else if (leech.subject_type === "vocabulary" && subject.data.readings) {
        const primaryReadings = subject.data.readings.filter((r) => r.primary);
        primaryReading = primaryReadings.length > 0
          ? primaryReadings[0].reading
          : (subject.data.readings.length > 0
            ? subject.data.readings[0].reading
            : "");
      } else if (leech.subject_type === "radical") {
        primaryReading = "N/A"; // Radicals don't have readings
      }

      // Get meanings
      const primaryMeanings = subject.data.meanings.filter((m) => m.primary);
      const secondaryMeanings = subject.data.meanings.filter((m) => !m.primary);

      primaryMeaning = primaryMeanings.length > 0
        ? primaryMeanings[0].meaning
        : "";
      otherMeanings = secondaryMeanings.map((m) => m.meaning).join(", ");
    } else {
      console.warn(
        `${leech.subject_type} subject ${leech.subject_id} not found in processed data`,
      );
      characters = `[${leech.subject_type} ${leech.subject_id}]`;
      primaryReading = "[Unknown]";
      primaryMeaning = "[Unknown]";
    }

    enhancedLeeches.push({
      ...leech,
      characters,
      primary_reading: primaryReading,
      primary_meaning: primaryMeaning,
      other_meanings: otherMeanings,
      level,
    });
  }

  return enhancedLeeches;
}

async function ensureReviewStatistics(): Promise<ReviewStatistic[]> {
  const reviewStatsPath = "data/processed/review_statistics.json";

  if (!fs.existsSync(reviewStatsPath)) {
    console.log("Review statistics data not found. Fetching from API...");

    const reviewStats = await fetchAllData<ReviewStatistic>(
      "https://api.wanikani.com/v2/review_statistics",
    );

    console.log(`Fetched ${reviewStats.length} review statistics`);

    const today = new Date().toISOString().split("T")[0];
    const rawDir = "data/raw/review_statistics";

    if (!fs.existsSync(rawDir)) {
      fs.mkdirSync(rawDir, { recursive: true });
    }

    const rawFilePath = `${rawDir}/${today}.json`;
    fs.writeFileSync(rawFilePath, JSON.stringify(reviewStats, null, 2));

    if (!fs.existsSync("data/processed")) {
      fs.mkdirSync("data/processed", { recursive: true });
    }

    fs.writeFileSync(reviewStatsPath, JSON.stringify(reviewStats, null, 2));

    console.log(`Saved review statistics data`);
    return reviewStats;
  }

  return JSON.parse(fs.readFileSync(reviewStatsPath, "utf-8"));
}

async function main() {
  console.log("Analyzing review statistics for leeches...");

  // Check for --include-burned flag (opposite of the old behavior)
  const excludeBurned = !Deno.args.includes("--include-burned");

  const reviewStats = await ensureReviewStatistics();
  console.log(`Loaded ${reviewStats.length} review statistics`);

  console.log("Loading subject data...");
  const subjectData = await ensureSubjectData();
  console.log(
    `Loaded ${subjectData.kanji.size} kanji, ${subjectData.vocabulary.size} vocabulary, and ${subjectData.radical.size} radicals`,
  );

  let burnedSubjectIds: Set<number> | undefined;
  if (excludeBurned) {
    console.log("Loading assignment data to exclude burned subjects...");
    const assignments = ensureAssignmentData();
    burnedSubjectIds = getBurnedSubjectIds(assignments);
    console.log(`Found ${burnedSubjectIds.size} burned subjects to exclude`);
  }

  // Debug: Check for missing subjects
  const missingSubjects = { kanji: 0, vocabulary: 0, radical: 0, other: 0 };
  for (
    const leech of identifyLeeches(reviewStats, excludeBurned, burnedSubjectIds)
      .slice(0, 10)
  ) {
    if (
      leech.subject_type === "kanji" && !subjectData.kanji.has(leech.subject_id)
    ) {
      missingSubjects.kanji++;
    } else if (
      leech.subject_type === "vocabulary" &&
      !subjectData.vocabulary.has(leech.subject_id)
    ) {
      missingSubjects.vocabulary++;
    } else if (
      leech.subject_type === "radical" &&
      !subjectData.radical.has(leech.subject_id)
    ) {
      missingSubjects.radical++;
    } else if (
      !["kanji", "vocabulary", "radical"].includes(leech.subject_type)
    ) {
      missingSubjects.other++;
    }
  }
  if (Object.values(missingSubjects).some((v) => v > 0)) {
    console.log(
      `Missing subjects in first 10 leeches: ${
        JSON.stringify(missingSubjects)
      }`,
    );
  }

  const leeches = identifyLeeches(reviewStats, excludeBurned, burnedSubjectIds);
  console.log(
    `\nFound ${leeches.length} potential leeches${
      excludeBurned ? " (excluding burned subjects)" : ""
    }`,
  );

  const enhancedLeeches = enhanceLeechesWithSubjectDetails(
    leeches,
    subjectData,
  );

  // Display summary table
  console.log("\nTop 20 leeches:");
  console.log("=".repeat(100));
  console.log(
    "Characters | Reading     | Meaning              | Type     | Level | Accuracy | Reviews | Score",
  );
  console.log("-".repeat(100));

  for (const leech of enhancedLeeches.slice(0, 20)) {
    console.log(
      `${leech.characters.padEnd(10)} | ` +
        `${leech.primary_reading.padEnd(11)} | ` +
        `${leech.primary_meaning.slice(0, 20).padEnd(20)} | ` +
        `${leech.subject_type.padEnd(8)} | ` +
        `${leech.level.toString().padStart(5)} | ` +
        `${leech.accuracy.toFixed(1).padStart(8)}% | ` +
        `${leech.total_reviews.toString().padStart(7)} | ` +
        `${leech.leech_score.toFixed(1).padStart(5)}`,
    );
  }

  if (enhancedLeeches.length > 20) {
    console.log(`\n... and ${enhancedLeeches.length - 20} more`);
  }

  // Ensure output directory exists
  if (!fs.existsSync("output")) {
    fs.mkdirSync("output", { recursive: true });
  }

  // Generate CSV
  const csvHeaders = [
    "characters",
    "primary_reading",
    "primary_meaning",
    "other_meanings",
    "subject_type",
    "level",
    "total_reviews",
    "accuracy",
    "meaning_accuracy",
    "reading_accuracy",
    "leech_score",
    "subject_id",
  ];

  const csvRows = enhancedLeeches.map((leech) => [
    leech.characters,
    leech.primary_reading,
    leech.primary_meaning,
    leech.other_meanings,
    leech.subject_type,
    leech.level.toString(),
    leech.total_reviews.toString(),
    leech.accuracy.toString(),
    leech.meaning_accuracy.toString(),
    leech.reading_accuracy.toString(),
    leech.leech_score.toString(),
    leech.subject_id.toString(),
  ]);

  const csvContent = [csvHeaders, ...csvRows];
  const csvPath = excludeBurned
    ? "output/leeches_no_burned.csv"
    : "output/leeches.csv";
  const csvFile = await Deno.open(csvPath, {
    write: true,
    create: true,
    truncate: true,
  });

  await writeCSV(csvFile, csvContent);
  console.log(`\nCSV export saved to ${csvPath}`);

  // Save detailed JSON analysis
  const jsonPath = excludeBurned
    ? "output/leeches_analysis_no_burned.json"
    : "output/leeches_analysis.json";
  const analysis = {
    generated_at: new Date().toISOString(),
    total_subjects_analyzed: reviewStats.length,
    total_leeches_found: enhancedLeeches.length,
    burned_subjects_excluded: excludeBurned,
    burned_subjects_count: excludeBurned ? burnedSubjectIds?.size || 0 : null,
    criteria: {
      min_reviews: 5,
      accuracy_threshold: 80,
      leech_score_threshold: 30,
    },
    leeches: enhancedLeeches,
  };

  fs.writeFileSync(jsonPath, JSON.stringify(analysis, null, 2));
  console.log(`Detailed JSON analysis saved to ${jsonPath}`);
}

if (import.meta.main) {
  main().catch(console.error);
}
