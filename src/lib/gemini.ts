import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is not set. Please add it to your environment variables.");
}

export const ai = new GoogleGenAI({ apiKey });

export function getAi() {
  const key = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("No API key found.");
  }
  return new GoogleGenAI({ apiKey: key });
}
