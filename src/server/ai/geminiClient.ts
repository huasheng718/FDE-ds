import { GoogleGenAI } from '@google/genai';

export function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? new GoogleGenAI({ apiKey: key }) : null;
}

export async function generateText(prompt: string): Promise<string> {
  const client = getGeminiClient();
  if (!client) throw new Error('AI_NOT_CONFIGURED');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
  const response = await client.models.generateContent({ model, contents: prompt });
  return response.text?.trim() || '';
}
