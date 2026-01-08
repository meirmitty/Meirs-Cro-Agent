import { StateGraph, END, START, Annotation } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { analyzeWebsite } from "./websiteAnalyzer.js";
import type { AgentState, ABTestRecommendation, WebsiteAnalysis } from "./types.js";
import { log } from "console";

let llm: ChatOpenAI | null = null;

function getLLM(): ChatOpenAI {
  if (!llm) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY environment variable is not set");
    }
    // Use gpt-4o-mini for cost efficiency, or gpt-4o for better quality
    // Change this based on your needs and quota
    const modelName = process.env.OPENAI_MODEL || "gpt-4o-mini";
    llm = new ChatOpenAI({
      modelName,
      temperature: 0.7,
      maxRetries: 10, 
    });
  }
  return llm;
}

// Define state annotation with reducers
const StateAnnotation = Annotation.Root({
  targetUrl: Annotation<string>(),
  competitorUrls: Annotation<[string, string, string]>(),
  targetAnalysis: Annotation<WebsiteAnalysis | null>(),
  competitorAnalyses: Annotation<WebsiteAnalysis[]>(),
  recommendations: Annotation<ABTestRecommendation[]>(),
  error: Annotation<string | null>(),
});

type GraphState = typeof StateAnnotation.State;

async function analyzeTargetWebsite(state: GraphState): Promise<Partial<GraphState>> {
  try {
    console.log(`Analyzing target website: ${state.targetUrl}`);
    const analysis = await analyzeWebsite(state.targetUrl);
    return { targetAnalysis: analysis };
  } catch (error) {
    return {
      error: `Failed to analyze target website: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

async function analyzeCompetitors(state: GraphState): Promise<Partial<GraphState>> {
  try {
    console.log("Analyzing competitor websites...");
    const analyses: WebsiteAnalysis[] = [];

    for (const url of state.competitorUrls) {
      try {
        console.log(`  - ${url}`);
        const analysis = await analyzeWebsite(url);
        analyses.push(analysis);
      } catch (error) {
        console.error(`  Failed to analyze ${url}:`, error);
        // Continue with other competitors
      }
    }

    return { competitorAnalyses: analyses };
  } catch (error) {
    return {
      error: `Failed to analyze competitors: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

async function generateRecommendations(state: GraphState): Promise<Partial<GraphState>> {
  if (!state.targetAnalysis || state.competitorAnalyses.length === 0) {
    return {
      error: "Missing website analyses. Cannot generate recommendations.",
    };
  }

  try {
    console.log("Generating CRO recommendations...");

    // Format competitor data for LLM
    const competitorData = state.competitorAnalyses
      .map(
        (comp, idx) => `
Competitor ${idx + 1} (${comp.url}):
- Title: ${comp.title}
- Hero: ${comp.heroSection.headline} | CTA: ${comp.heroSection.ctaText || "N/A"}
- Navigation: ${comp.navigation.structure} (Sticky: ${comp.navigation.sticky})
- Forms: ${comp.forms.length} form(s) - ${comp.forms.map((f) => `${f.placement}: ${f.fields.join(", ")}`).join("; ")}
- Social Proof: ${comp.socialProof.map((sp) => `${sp.type} (${sp.placement})`).join(", ") || "None"}
- Pricing: ${comp.pricing.display}
- Trust Signals: ${comp.trustSignals.join(", ") || "None"}
- Structure: ${comp.pageStructure}
`
      )
      .join("\n");

    const targetData = `
Target Website (${state.targetAnalysis.url}):
- Title: ${state.targetAnalysis.title}
- Hero: ${state.targetAnalysis.heroSection.headline} | CTA: ${state.targetAnalysis.heroSection.ctaText || "N/A"}
- Navigation: ${state.targetAnalysis.navigation.structure} (Sticky: ${state.targetAnalysis.navigation.sticky})
- Forms: ${state.targetAnalysis.forms.length} form(s) - ${state.targetAnalysis.forms.map((f) => `${f.placement}: ${f.fields.join(", ")}`).join("; ")}
- Social Proof: ${state.targetAnalysis.socialProof.map((sp) => `${sp.type} (${sp.placement})`).join(", ") || "None"}
- Pricing: ${state.targetAnalysis.pricing.display}
- Trust Signals: ${state.targetAnalysis.trustSignals.join(", ") || "None"}
- Structure: ${state.targetAnalysis.pageStructure}
`;

    const prompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        `You are an expert CRO (Conversion Rate Optimization) consultant. Your task is to analyze competitor websites and generate actionable A/B test recommendations for a target website.

CRITICAL REQUIREMENTS:
1. Generate exactly 3 A/B test recommendations
2. Each recommendation must be meaningfully different and non-generic
3. Recommendations must be plausibly capable of improving real outcomes (purchases, sign-ups, average order value)
4. Control vs Variant definitions must be precise enough for a product/design/engineering team to implement without clarification
5. Each recommendation must cite specific competitor evidence
6. Recommendations should focus on high-impact areas: hero sections, CTAs, forms, social proof, navigation, pricing displays

OUTPUT FORMAT (JSON):
{{
  "recommendations": [
    {{
      "title": "Clear, specific test title",
      "whatToChange": {{
        "control": "Current state description (specific and measurable)",
        "variant": "Proposed change description (specific and measurable)"
      }},
      "why": {{
        "competitorEvidence": "Specific evidence from competitor(s) - cite which competitor and what they do",
        "croRationale": "CRO theory/rationale explaining why this should improve conversions"
      }},
      "hypothesis": "If-then hypothesis statement",
      "whereToImplement": {{
        "pages": ["specific page(s) where to implement"],
        "placement": "Exact placement description (e.g., 'Hero section, 50px below headline')"
      }}
    }}
  ]
}}

Make sure each recommendation:
- Is actionable and specific (not vague like "improve CTA")
- Has measurable differences between control and variant
- Cites which competitor(s) show the pattern
- Explains the CRO principle behind it
- Specifies exact placement and pages`,
      ],
      [
        "human",
        `Target Website Analysis:
{targetData}

Competitor Analyses:
{competitorData}

Generate 3 A/B test recommendations based on what works well for the competitors. Focus on meaningful, actionable tests that could improve conversions.`,
      ],
    ]);

    const model = getLLM();
    const chain = prompt.pipe(model);
    const response = await chain.invoke({
      targetData,
      competitorData,
    });

    // Parse the JSON response
    const content = response.content as string;
    
    // Try to extract JSON from the response
    let jsonString: string | null = null;
    
    // First try to find JSON in code blocks
    const codeBlockMatch = content.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (codeBlockMatch && codeBlockMatch[1]) {
      jsonString = codeBlockMatch[1];
    } else {
      // Try to find JSON directly
      const directMatch = content.match(/\{[\s\S]*\}/);
      if (directMatch && directMatch[0]) {
        jsonString = directMatch[0];
      }
    }
    
    if (!jsonString) {
      throw new Error(`No JSON found in LLM response. Response: ${content.substring(0, 500)}`);
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (parseError) {
      throw new Error(`Failed to parse JSON: ${parseError instanceof Error ? parseError.message : String(parseError)}. JSON string: ${jsonString.substring(0, 200)}`);
    }
    
    const recommendations: ABTestRecommendation[] = parsed.recommendations || [];

    if (recommendations.length !== 3) {
      throw new Error(`Expected 3 recommendations, got ${recommendations.length}`);
    }

    // Validate structure
    for (const rec of recommendations) {
      if (!rec.title || !rec.whatToChange || !rec.why || !rec.hypothesis || !rec.whereToImplement) {
        throw new Error("Invalid recommendation structure");
      }
    }

    return { recommendations };
  } catch (error) {
    let errorMessage = error instanceof Error ? error.message : String(error);
    
    // Provide helpful error messages for common issues
    if (errorMessage.includes("429") || errorMessage.includes("quota")) {
      errorMessage = `OpenAI API quota exceeded. Please check your billing at https://platform.openai.com/account/billing. Original error: ${errorMessage}`;
    } else if (errorMessage.includes("401") || errorMessage.includes("Invalid API key")) {
      errorMessage = `Invalid OpenAI API key. Please check your OPENAI_API_KEY in .env file. Original error: ${errorMessage}`;
    }
    
    return {
      error: `Failed to generate recommendations: ${errorMessage}`,
    };
  }
}

// Define the graph
const workflow = new StateGraph(StateAnnotation)
  .addNode("analyzeTarget", analyzeTargetWebsite)
  .addNode("analyzeCompetitors", analyzeCompetitors)
  .addNode("generateRecommendations", generateRecommendations)
  .addEdge(START, "analyzeTarget")
  .addEdge("analyzeTarget", "analyzeCompetitors")
  .addEdge("analyzeCompetitors", "generateRecommendations")
  .addEdge("generateRecommendations", END);

export const agent = workflow.compile();
