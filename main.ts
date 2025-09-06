import { fetchAllData } from "./src/utils/index.ts";

async function promptUser(message: string): Promise<boolean> {
  console.log(message);
  const input = prompt("Enter y/n: ");
  return input?.toLowerCase() === 'y' || input?.toLowerCase() === 'yes';
}

async function updateCache() {
  console.log("🔄 Updating WaniKani cache...");
  
  const endpoints = [
    { name: "assignments", url: "https://api.wanikani.com/v2/assignments" },
    { name: "kanji", url: "https://api.wanikani.com/v2/subjects?types=kanji" },
    { name: "vocabulary", url: "https://api.wanikani.com/v2/subjects?types=vocabulary" },
    { name: "level_progressions", url: "https://api.wanikani.com/v2/level_progressions" }
  ];

  for (const endpoint of endpoints) {
    console.log(`📥 Fetching ${endpoint.name}...`);
    try {
      const data = await fetchAllData(endpoint.url);
      console.log(`✅ Fetched ${data.length} ${endpoint.name} items`);
      
      // Save data to raw folder with timestamp or pagination
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `./data/raw/${endpoint.name}/${timestamp}.json`;
      
      // Ensure directory exists
      await Deno.mkdir(`./data/raw/${endpoint.name}`, { recursive: true });
      
      // Write the data in WaniKani API format
      await Deno.writeTextFile(filename, JSON.stringify({
        data: data,
        pages: null
      }, null, 2));
      
      console.log(`💾 Saved to ${filename}`);
    } catch (error) {
      console.error(`❌ Error fetching ${endpoint.name}:`, error);
    }
  }
}

async function processData() {
  console.log("⚙️  Processing data...");
  
  const commands = [
    { name: "assignments", cmd: ["deno", "task", "normalize-assignments"] },
    { name: "level progressions", cmd: ["deno", "task", "normalize-level-progressions"] },
    { name: "subjects", cmd: ["deno", "task", "normalize-subjects"] }
  ];

  for (const { name, cmd } of commands) {
    console.log(`📊 Processing ${name}...`);
    try {
      const process = new Deno.Command(cmd[0], {
        args: cmd.slice(1),
        stdout: "piped",
        stderr: "piped"
      });
      
      const { code, stdout, stderr } = await process.output();
      
      if (code === 0) {
        console.log(`✅ ${name} processed successfully`);
        if (stdout.length > 0) {
          console.log(new TextDecoder().decode(stdout));
        }
      } else {
        console.error(`❌ Error processing ${name}:`);
        console.error(new TextDecoder().decode(stderr));
      }
    } catch (error) {
      console.error(`❌ Error running ${name} process:`, error);
    }
  }
}

async function generateCSVs() {
  console.log("📈 Generating CSV files...");
  
  const csvCommands = [
    { name: "kanji CSV", cmd: ["deno", "task", "kanji"] },
    { name: "vocabulary CSV", cmd: ["deno", "task", "vocab"] },
    { name: "unlocked vocabulary analysis", cmd: ["deno", "task", "unlocked-vocab"] },
    { name: "leech analysis", cmd: ["deno", "task", "leeches"] }
  ];

  for (const { name, cmd } of csvCommands) {
    console.log(`📝 Generating ${name}...`);
    try {
      const process = new Deno.Command(cmd[0], {
        args: cmd.slice(1),
        stdout: "piped",
        stderr: "piped"
      });
      
      const { code, stdout, stderr } = await process.output();
      
      if (code === 0) {
        console.log(`✅ ${name} generated successfully`);
        if (stdout.length > 0) {
          console.log(new TextDecoder().decode(stdout));
        }
      } else {
        console.error(`❌ Error generating ${name}:`);
        console.error(new TextDecoder().decode(stderr));
      }
    } catch (error) {
      console.error(`❌ Error running ${name} generation:`, error);
    }
  }
}

async function main() {
  console.log("🌊 WaniKani Data Manager");
  console.log("========================");
  
  // Check if API key is set
  if (!Deno.env.get("WANIKANI_API_KEY")) {
    console.error("❌ WANIKANI_API_KEY environment variable not set");
    console.log("Please set your WaniKani API key in a .env file or environment variable");
    Deno.exit(1);
  }

  // Check if data directory exists (first time setup)
  let shouldUpdateCache = false;
  try {
    await Deno.stat("./data");
    // Data directory exists, prompt user
    shouldUpdateCache = await promptUser("🔄 Would you like to update the WaniKani cache with fresh data?");
  } catch {
    // Data directory doesn't exist, first time setup
    console.log("📁 No data directory found - performing first-time setup...");
    shouldUpdateCache = true;
  }
  
  if (shouldUpdateCache) {
    await updateCache();
    console.log("✅ Cache update completed\n");
  } else {
    console.log("⏭️  Skipping cache update\n");
  }

  // Process data
  await processData();
  console.log("✅ Data processing completed\n");

  // Generate CSVs
  await generateCSVs();
  console.log("✅ CSV generation completed\n");

  console.log("🎉 All tasks completed successfully!");
  console.log("📁 Check the 'output' folder for generated files");
}

if (import.meta.main) {
  main().catch(console.error);
}