import { GoogleGenAI } from "@google/genai";

// Initialize Gemini Client
export const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  return new GoogleGenAI({ apiKey });
};

export interface QAResult {
  category: "Spelling" | "Grammar" | "Alignment" | "Visuals" | "Content" | "Other" | "Added" | "Removed" | "Modified" | "Space" | "Typography" | "Color" | "Layout" | "Imagery" | "Interaction" | "Audio" | "Video Quality" | "Relevance" | "Pacing" | "Design";
  issue: string;
  suggestion: string;
  severity: "Low" | "Medium" | "High";
}

export interface AnalysisResponse {
  summary: string;
  results: QAResult[];
}
