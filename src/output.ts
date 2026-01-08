import type { ABTestRecommendation, RecommendationsOutput } from "./types.js";

export function formatMarkdownSummary(output: RecommendationsOutput): string {
  let markdown = `# CRO A/B Test Recommendations\n\n`;
  markdown += `Generated ${output.recommendations.length} actionable A/B test recommendations based on competitor analysis.\n\n`;
  markdown += `---\n\n`;

  output.recommendations.forEach((rec, idx) => {
    markdown += `## Recommendation ${idx + 1}: ${rec.title}\n\n`;

    markdown += `### What to Change\n\n`;
    markdown += `**Control (Current):**\n${rec.whatToChange.control}\n\n`;
    markdown += `**Variant (Proposed):**\n${rec.whatToChange.variant}\n\n`;

    markdown += `### Why\n\n`;
    markdown += `**Competitor Evidence:**\n${rec.why.competitorEvidence}\n\n`;
    markdown += `**CRO Rationale:**\n${rec.why.croRationale}\n\n`;

    markdown += `### Hypothesis\n\n`;
    markdown += `${rec.hypothesis}\n\n`;

    markdown += `### Where to Implement\n\n`;
    markdown += `- **Pages:** ${rec.whereToImplement.pages.join(", ")}\n`;
    markdown += `- **Placement:** ${rec.whereToImplement.placement}\n\n`;

    markdown += `---\n\n`;
  });

  return markdown;
}

export function formatJSONOutput(output: RecommendationsOutput): string {
  return JSON.stringify(output, null, 2);
}
