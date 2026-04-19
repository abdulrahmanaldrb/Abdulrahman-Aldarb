import { GoogleGenAI } from "@google/genai";
import { ProjectFile, GeminiResponse } from '../types';
import { getAIConfig } from './firebaseService';
import { SYSTEM_PROMPT } from '../constants';

// Reusing the getAIClient logic from geminiService would be ideal, 
// but for now we'll duplicate the simple getter or simpler: use a shared helper if we refactored.
// For speed, let's implement a lightweight client getter here.

let aiClient: GoogleGenAI | null = null;

const getAIClient = async () => {
    if (!aiClient) {
        let apiKey = import.meta.env.VITE_GEMINI_API_KEY;
        try {
            const config = await getAIConfig();
            if (config?.apiKey) {
                apiKey = config.apiKey;
            }
        } catch (e) {
            console.warn("Failed to fetch remote config for fixer");
        }

        if (!apiKey) throw new Error("API Key not found");
        aiClient = new GoogleGenAI({ apiKey });
    }
    return aiClient;
};

const FIXER_PROMPT = `You are an expert Code Fixer Agent.
Your task is to analyze a runtime error and the provided project files, then provide a corrected version of the file that caused the error.

Rules:
1. Return ONLY the JSON object with the fixed file content.
2. Use this format: { "files": [ { "name": "filename.js", "content": "...fixed content..." } ] }
3. Do not add markdown formatting or explanations outside the JSON.
4. Fix ONLY the specific error reported. Maintain the rest of the code as is.
`;

export async function fixRuntimeError(
    error: string,
    files: ProjectFile[],
    context?: string
): Promise<ProjectFile[]> {
    const ai = await getAIClient();
    const model = ai.models;

    const filesContext = files.map(f => `File: ${f.name}\n\`\`\`${f.language}\n${f.content}\n\`\`\``).join('\n\n');

    const userPrompt = `
    Error Details: ${error}
    Context: ${context || 'Runtime Error in browser (iframe)'}
    
    IMPORTANT: 
    - The error likely mentions "about:srcdoc". This refers to the preview iframe.
    - Check the 'Project Files' below to find the code that matches the error stack trace.
    - If the error message is in JSON format, parse it to find the line number and message.
    
    Project Files:
    ${filesContext}
    
    Please fix the code to resolve the error.
    `;

    let attempts = 0;
    const maxRetries = 3;

    while (attempts <= maxRetries) {
        try {
            const result = await model.generateContent({
                model: 'gemini-2.5-flash', // Fast and cheap
                contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                config: {
                    systemInstruction: FIXER_PROMPT,
                    responseMimeType: "application/json",
                    temperature: 0.1
                }
            });

            const responseText = result.text.trim();

            let cleanJson = responseText;
            // Remove markdown code blocks if present
            const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/) || responseText.match(/```\s*([\s\S]*?)\s*```/);
            if (jsonMatch && jsonMatch[1]) {
                cleanJson = jsonMatch[1].trim();
            }

            const json = JSON.parse(cleanJson);

            if (json.files && Array.isArray(json.files)) {
                return json.files;
            }
            return [];

        } catch (e: any) {
            console.warn(`Fixer attempt ${attempts + 1} failed:`, e.message);

            // internal helper to check for 503 or 429
            const isTransient = e.message?.includes('503') || e.message?.includes('overloaded') || e.message?.includes('429'); /* 429 is rate limit, also worth retrying carefully */

            if (isTransient && attempts < maxRetries) {
                attempts++;
                const delay = attempts * 2000; // 2s, 4s, 6s
                console.log(`Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
                continue;
            }

            // If not transient or retries exhausted, throw
            console.error("Fixer Agent failed permanently:", e);
            throw new Error(e.message || "Failed to generate fix");
        }
    }
    return [];
}
