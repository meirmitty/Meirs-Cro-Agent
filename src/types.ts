import { z } from "zod";

export const ABTestRecommendationSchema = z.object({
  title: z.string(),
  whatToChange: z.object({
    control: z.string(),
    variant: z.string(),
  }),
  why: z.object({
    competitorEvidence: z.string(),
    croRationale: z.string(),
  }),
  hypothesis: z.string(),
  whereToImplement: z.object({
    pages: z.array(z.string()),
    placement: z.string(),
  }),
});

export const RecommendationsOutputSchema = z.object({
  recommendations: z.array(ABTestRecommendationSchema),
});

export type ABTestRecommendation = z.infer<typeof ABTestRecommendationSchema>;
export type RecommendationsOutput = z.infer<typeof RecommendationsOutputSchema>;

export interface WebsiteAnalysis {
  url: string;
  title: string;
  heroSection: {
    headline: string;
    subheadline: string | null;
    ctaText: string | null;
    ctaStyle: string | null;
  };
  navigation: {
    structure: string;
    sticky: boolean;
  };
  forms: Array<{
    fields: string[];
    submitButton: string;
    placement: string;
  }>;
  socialProof: Array<{
    type: string;
    content: string;
    placement: string;
  }>;
  pricing: {
    display: string;
    structure: string;
  };
  trustSignals: string[];
  pageStructure: string;
}

export interface AgentState {
  targetUrl: string;
  competitorUrls: [string, string, string];
  targetAnalysis: WebsiteAnalysis | null;
  competitorAnalyses: WebsiteAnalysis[];
  recommendations: ABTestRecommendation[];
  error: string | null;
}
