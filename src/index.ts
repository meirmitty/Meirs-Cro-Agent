import "dotenv/config";
import { agent } from "./agent.js";
import { formatMarkdownSummary, formatJSONOutput } from "./output.js";
import type { AgentState } from "./types.js";
import * as fs from "fs";
import * as path from "path";

async function main() {
  // Get URLs from command line arguments or use defaults for testing
  const args = process.argv.slice(2);

  let targetUrl: string;
  let competitorUrls: [string, string, string];

  if (args.length >= 4) {
    targetUrl = args[0];
    competitorUrls = [args[1], args[2], args[3]];
  } else {
    console.error("Usage: npm run dev <targetUrl> <competitor1> <competitor2> <competitor3>");
    console.error("Example: npm run dev https://example.com https://competitor1.com https://competitor2.com https://competitor3.com");
    process.exit(1);
  }

  // Validate URLs
  try {
    new URL(targetUrl);
    competitorUrls.forEach((url) => new URL(url));
  } catch (error) {
    console.error("Invalid URL format. Please provide valid URLs.");
    process.exit(1);
  }

  console.log("🚀 Starting CRO Recommendation Agent\n");
  console.log(`Target: ${targetUrl}`);
  console.log(`Competitors: ${competitorUrls.join(", ")}\n`);

  // Check for required API keys
  if (!process.env.OPENAI_API_KEY) {
    console.error("❌ Error: OPENAI_API_KEY environment variable is not set");
    console.error("Please set it with: export OPENAI_API_KEY=your_key_here");
    process.exit(1);
  }

  if (!process.env.TAVILY_API_KEY) {
    console.error("❌ Error: TAVILY_API_KEY environment variable is not set");
    console.error("Please set it with: export TAVILY_API_KEY=your_key_here");
    console.error("Get your API key from: https://tavily.com");
    process.exit(1);
  }

  const initialState: AgentState = {
    targetUrl,
    competitorUrls,
    targetAnalysis: null,
    competitorAnalyses: [],
    recommendations: [],
    error: null,
  };

  try {
    const result = await agent.invoke(initialState);

    if (result.error) {
      console.error(`❌ Error: ${result.error}`);
      process.exit(1);
    }

    if (!result.recommendations || result.recommendations.length === 0) {
      console.error("❌ No recommendations generated");
      process.exit(1);
    }

    const output = {
      recommendations: result.recommendations,
    };

    // Generate outputs
    const jsonOutput = formatJSONOutput(output);
    const markdownOutput = formatMarkdownSummary(output);

    // Save to files
    const outputDir = path.join(process.cwd(), "output");
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const jsonPath = path.join(outputDir, `recommendations-${timestamp}.json`);
    const markdownPath = path.join(outputDir, `recommendations-${timestamp}.md`);

    fs.writeFileSync(jsonPath, jsonOutput, "utf-8");
    fs.writeFileSync(markdownPath, markdownOutput, "utf-8");

    console.log("\n✅ Recommendations generated successfully!\n");
    console.log(`📄 JSON output: ${jsonPath}`);
    console.log(`📄 Markdown output: ${markdownPath}\n`);

    // Also print markdown to console
    console.log(markdownOutput);
  } catch (error) {
    console.error("❌ Fatal error:", error instanceof Error ? error.message : String(error));
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main();
