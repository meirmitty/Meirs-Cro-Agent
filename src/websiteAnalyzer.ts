import { tavily } from "@tavily/core";
import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { WebsiteAnalysis } from "./types.js";

let tavilyClient: ReturnType<typeof tavily> | null = null;
let llm: ChatOpenAI | null = null;

function getTavilyClient() {
  if (!tavilyClient) {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      throw new Error("TAVILY_API_KEY environment variable is not set. Get your API key from https://tavily.com");
    }
    tavilyClient = tavily({ apiKey });
  }
  return tavilyClient;
}

function getLLM() {
  if (!llm) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY environment variable is not set");
    }
    llm = new ChatOpenAI({
      modelName: "gpt-4o", // Use mini for faster/cheaper extraction
      temperature: 0,
    });
  }
  return llm;
}

export async function analyzeWebsite(url: string): Promise<WebsiteAnalysis> {
  try {
    const client = getTavilyClient();
    
    // Use Tavily's Extract API with advanced mode for better content extraction
    const extractResponse = await client.extract([url], {
      extractDepth: "advanced", // Use advanced mode for better extraction
    });

    if (!extractResponse.results || extractResponse.results.length === 0) {
      throw new Error(`Tavily returned no results for ${url}`);
    }

    const result = extractResponse.results[0];
    // Tavily returns content in rawContent field
    const content = (result as any).rawContent || (result as any).content || "";

    if (!content) {
      throw new Error(`No content extracted from ${url}`);
    }

    // Use LLM to extract structured CRO data from Tavily's content
    const analysis = await extractCRODataWithLLM(url, content);

    return analysis;
  } catch (error) {
    throw new Error(`Error analyzing website ${url}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function extractCRODataWithLLM(url: string, content: string): Promise<WebsiteAnalysis> {
  const model = getLLM();
  
  // Truncate content if too long (keep first 8000 chars for context)
  const truncatedContent = content.length > 8000 ? content.substring(0, 8000) + "..." : content;

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      `You are a CRO (Conversion Rate Optimization) analyst. Extract structured data from website content.

Extract the following information and return ONLY valid JSON matching this exact structure:
{{
  "title": "Page title",
  "heroSection": {{
    "headline": "Main headline text or 'Not found'",
    "subheadline": "Subheadline text or null",
    "ctaText": "Call-to-action button/link text or null",
    "ctaStyle": "Description of CTA style (e.g., 'Primary button', 'Secondary link') or null"
  }},
  "navigation": {{
    "structure": "Navigation links separated by ' | ' or 'Not found'",
    "sticky": true/false
  }},
  "forms": [
    {{
      "fields": ["field1", "field2"],
      "submitButton": "Submit button text",
      "placement": "Hero section" | "Sidebar" | "Footer" | "Popup/Modal" | "Main content"
    }}
  ],
  "socialProof": [
    {{
      "type": "Testimonial" | "Customer Count" | "Brand Logos" | "Reviews",
      "content": "The actual content text",
      "placement": "Hero section" | "Footer" | "Sidebar" | "Main content"
    }}
  ],
  "pricing": {{
    "display": "Pricing amounts found (e.g., '$29/month, $99/year') or 'Not found'",
    "structure": "Description like '3 tiers found' or 'Single pricing' or 'Not found'"
  }},
  "trustSignals": ["Security badges", "Money-back guarantee", "Certifications", "Awards/Badges"],
  "pageStructure": "Section flow like 'Header → Hero → Features → Testimonials → Pricing → Footer'"
}}

Be thorough and extract all visible CRO elements. If something isn't found, use appropriate defaults (null, "Not found", empty arrays).`,
    ],
    [
      "human",
      `Extract CRO data from this website content:

URL: {url}

Content:
{content}

Return ONLY the JSON object, no other text.`,
    ],
  ]);

  const chain = prompt.pipe(model);
  const response = await chain.invoke({
    url,
    content: truncatedContent,
  });

  // Parse JSON from response
  const contentText = response.content as string;
  let jsonString: string | null = null;

  // Try to extract JSON from the response
  const codeBlockMatch = contentText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (codeBlockMatch && codeBlockMatch[1]) {
    jsonString = codeBlockMatch[1];
  } else {
    const directMatch = contentText.match(/\{[\s\S]*\}/);
    if (directMatch && directMatch[0]) {
      jsonString = directMatch[0];
    }
  }

  if (!jsonString) {
    throw new Error(`No JSON found in LLM response for ${url}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch (parseError) {
    throw new Error(`Failed to parse JSON from LLM: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
  }

  // Validate and return with URL
  return {
    url,
    title: parsed.title || "Not found",
    heroSection: {
      headline: parsed.heroSection?.headline || "Not found",
      subheadline: parsed.heroSection?.subheadline || null,
      ctaText: parsed.heroSection?.ctaText || null,
      ctaStyle: parsed.heroSection?.ctaStyle || null,
    },
    navigation: {
      structure: parsed.navigation?.structure || "Not found",
      sticky: parsed.navigation?.sticky || false,
    },
    forms: parsed.forms || [],
    socialProof: parsed.socialProof || [],
    pricing: {
      display: parsed.pricing?.display || "Not found",
      structure: parsed.pricing?.structure || "Not found",
    },
    trustSignals: parsed.trustSignals || [],
    pageStructure: parsed.pageStructure || "Unknown",
  };
}

