/// <reference types="vite/client" />
// services/geminiService.ts

import { GoogleGenAI } from "@google/genai";
import { GeminiResponse, ProjectFile, ChatMessage } from '../types';
import { SYSTEM_PROMPT } from '../constants';
import { getAIConfig } from './firebaseService';

let aiClient: GoogleGenAI | null = null;

const getAIClient = () => {
  if (!aiClient) {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      console.error("VITE_GEMINI_API_KEY is missing!");
      throw new Error("API Key not found. Please check your .env.local file.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
};

let systemPromptCache: string | null = null;

async function getSystemPrompt(): Promise<string> {
  if (systemPromptCache) {
    return systemPromptCache;
  }
  try {
    const config = await getAIConfig();
    if (config && config.systemPrompt) {
      console.log("Using remote AI system prompt.");
      systemPromptCache = config.systemPrompt;
      return systemPromptCache;
    }
  } catch (error) {
    console.error("Failed to fetch remote AI config, using default.", error);
  }
  // Fallback to local constant
  console.log("Using default AI system prompt.");
  systemPromptCache = SYSTEM_PROMPT;
  return systemPromptCache;
}

/**
 * Parses the final, complete Markdown response from the AI into a structured GeminiResponse object.
 * @param markdownText The full response from the AI.
 * @returns A GeminiResponse object.
 */
function parseFinalResponse(markdownText: string): Omit<GeminiResponse, 'rawMarkdown'> {
  const jsonRegex = /```json\s*([\s\S]*?)\s*```/;
  const planRegex = /### (?:Plan|خطة)\s*([\s\S]*?)(?=```json|###)/;

  // More robust, order-agnostic regexes. They stop at the next heading, the footer, or the end of the string.
  const boundary = `(?=\\n###|\\*For custom development|\\*للتطوير المخصص|$)`;

  // We must remove the JSON block from the text to ensure it doesn't leak into Summary/Answer
  let textWithoutJson = markdownText;
  const jsonMatch = markdownText.match(jsonRegex);
  let files: ProjectFile[] = [];

  if (jsonMatch && jsonMatch[1]) {
    try {
      // Clean up any potential markdown artifacts or comments within the JSON block
      let cleanJson = jsonMatch[1].replace(/\/\/.*$/gm, '').trim();

      // Fix common JSON issues: unescaped newlines within strings
      // This regex looks for newlines that are NOT followed by a quote or typical JSON structure characters,
      // which usually implies they are inside a string value.
      // A simple but effective method is to replace literal newlines with \n if they seem to be inside a string.
      // However, a safer bet for now is to try standard parse, and if it fails, try to sanitize control chars.

      try {
        files = JSON.parse(cleanJson).files;
      } catch (firstError) {
        // Aggressive sanitization for "Bad control character" (newlines in strings)
        // We replace actual newline characters with \n, but we need to be careful not to break the structure.
        // Often the AI just outputs a multiline string without escaping.
        // Strategy: Replace newlines with \n ONLY if they are inside quotes? Hard to detect with regex.
        // Fallback strategy: Use a more permissive parser or try to fix known bad chars.

        // Fix: Escape newlines and tabs that are raw control characters
        cleanJson = cleanJson.replace(/[\n\r]/g, '\\n').replace(/\t/g, '\\t');
        files = JSON.parse(cleanJson).files;
      }

      // Remove the JSON block from the text used for display
      textWithoutJson = markdownText.replace(jsonMatch[0], '');
    } catch (e) {
      console.error("Failed to parse JSON from final response:", e);
      // Attempt recovery...
      try {
        const arrayMatch = jsonMatch[1].match(/\[[\s\S]*\]/);
        if (arrayMatch) {
          const possibleFiles = JSON.parse(`{ "files": ${arrayMatch[0]} }`).files;
          if (Array.isArray(possibleFiles)) {
            files = possibleFiles;
            textWithoutJson = markdownText.replace(jsonMatch[0], ''); // Remove if successfully parsed
          }
        }
      } catch (retryError) {
        console.error("Retry parsing failed:", retryError);
      }
    }
  }

  const summaryRegex = new RegExp(`### (?:Summary|ملخص)\\s*([\\s\\S]*?)${boundary}`);
  const suggestionsRegex = new RegExp(`### (?:Suggestions|اقتراحات)\\s*([\\s\\S]*?)${boundary}`);
  const answerRegex = new RegExp(`### (?:Answer|إجابة)\\s*([\\s\\S]*?)${boundary}`);

  const footerRegex = /\*(?:For custom development and AI solutions, contact the platform developer, Eng. Abdulrahman Al-Darb\.|للتطوير المخصص وحلول الذكاء الاصطناعي، تواصل مع مطور المنصة م\. عبدالرحمن الدرب\.)\*/;

  // Helper to clean up matched markdown
  const cleanMatch = (match: RegExpMatchArray | null) => match?.[1]?.trim() || '';

  // Use the ORIGINAL text for Plan because Plan usually comes BEFORE JSON.
  // Using textWithoutJson might accidentally merge Plan with subsequent sections if formatting is tight.
  // actually, if we replaced JSON with empty string, the plan might just end abruptly.
  // The planRegex looks for (?=```json). If we removed it, this regex might fail on textWithoutJson.
  // So we run regexes on the ORIGINAL markdownText, but we trust the regex boundaries.
  // However, specifically for 'Summary' or 'Answer' which comes AFTER json, we want to ensure we don't accidentally pick up the JSON if regex fails.

  const plan = cleanMatch(markdownText.match(planRegex));

  // For summary, use textWithoutJson if possible, or just trust the regex.
  // The issue in the screenshot was raw code appearing. 
  // If we assume the prompt structure is Phase 1.. Phase 3 (Code).. Phase 4 (Summary).
  // Then Summary captures everything after "### Summary".
  // If JSON is BEFORE Summary, the summaryRegex on standard text works fine.
  // If JSON is AFTER Summary (bad model behavior), summaryRegex might capture it.
  // Removing JSON from text checks this case.

  const summary = cleanMatch(textWithoutJson.match(summaryRegex));
  const suggestionsText = cleanMatch(textWithoutJson.match(suggestionsRegex));
  const suggestions = suggestionsText.split('\n').map(s => s.replace(/^- /, '').trim()).filter(Boolean);
  const footer = markdownText.match(footerRegex)?.[0] || '';

  // Agent dialogue often appears at the start, before any "###" headers.
  // We might want to capture that as "Answer" or "Dialogue".
  // Currently 'answerRegex' looks for "### Answer". 
  // If the model starts talking immediately (Phase 1), we should capture that.
  let answer = cleanMatch(textWithoutJson.match(answerRegex));

  if (!answer) {
    // Fallback: Capture text from start until the first "###" header or Code Block
    const introMatch = textWithoutJson.match(/^([\s\S]*?)(?=###|```json)/);
    if (introMatch) {
      answer = introMatch[1].trim();
    }
  }

  return {
    files: files || [],
    responseMessage: {
      plan: plan,
      summary: summary,
      answer: answer,
      suggestions: suggestions,
      footer: footer,
    },
  };
}


export async function generateCodeStream(
  prompt: string,
  currentFiles: ProjectFile[],
  chatHistory: ChatMessage[],
  language: 'ar' | 'en',
  onChunk: (textChunk: string) => void,
  signal: AbortSignal,
  images?: string[]
): Promise<GeminiResponse> {

  let systemInstruction = await getSystemPrompt();
  let modelName = 'gemini-2.5-flash'; // User requested 2.5 flash
  let currentAi = getAIClient();

  try {
    const config = await getAIConfig();
    if (config) {
      if (config.model) {

        // Fallback if config has invalid model
        if (config.model.includes('3.0')) {
          modelName = 'gemini-2.5-pro';
        } else {
          modelName = config.model;
        }
      }
      if (config.apiKey) {
        currentAi = new GoogleGenAI({ apiKey: config.apiKey });
      }
    }
  } catch (e) {
    console.warn("Failed to load AI config, using defaults.");
  }

  const historyForContext = chatHistory
    .slice(-6)
    .filter(msg => msg.role !== 'system')
    .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
    .join('\n\n');

  const textPrompt = `
      <system_directive>
        You are an expert Senior Frontend Engineer and UI/UX Designer.
        Your goal is to create "Premium", "High-Value", and "State-of-the-Art" web applications.
        
        CRITICAL DESIGN REQUIREMENTS:
        1. **Visual Excellence**: Use glassmorphism, sophisticated gradients, and smooth animations.
        2. **Modern Stack**: Use Tailwind CSS for styling. Avoid inline styles.
        3. **Interactive**: Add hover effects, transitions, and micro-interactions.
        4. **Responsive**: Ensure perfect rendering on all devices.
        5. **Code Quality**: Write clean, modular, and error-free **Vanilla JavaScript** code.
        6. **NO FRAMEWORKS**: Do NOT use React, Vue, or Angular. Use Vanilla JavaScript.
        7. **Project Structure**: You MUST split the code into separate files: 'index.html', 'style.css', and 'script.js'. Do NOT embed everything in one file. Ensure 'index.html' correctly links to 'style.css' and 'script.js'.
      </system_directive>

      <language_preference>${language}</language_preference>
      <conversation_history>${historyForContext}</conversation_history>
      <user_request>${prompt}</user_request>
      <project_files>${JSON.stringify(currentFiles, null, 2)}</project_files>
    `;

  const promptParts: any[] = [{ text: textPrompt }];

  if (images && images.length > 0) {
    images.forEach(img => {
      // Extract base64 data and mime type safely
      // Format: data:image/png;base64,.....
      const parts = img.split(',');
      if (parts.length === 2) {
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        const data = parts[1];

        if (data) {
          promptParts.push({
            inlineData: {
              data: data,
              mimeType: mimeType,
            },
          });
        }
      }
    });
  }

  let attempts = 0;
  const maxRetries = 3;

  // User requested ONLY gemini-2.5-flash
  const fallbackModels = ['gemini-2.5-flash'];
  // Remove duplicates
  const uniqueModels = [...new Set(fallbackModels)];

  let currentModelIndex = 0;

  while (currentModelIndex < uniqueModels.length) {
    const currentModel = uniqueModels[currentModelIndex];

    try {
      const responseStream = await currentAi.models.generateContentStream({
        model: currentModel,
        contents: [{ role: 'user', parts: promptParts }],
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2,
        },
      });

      let aggregatedResponseText = '';
      for await (const chunk of responseStream) {
        signal.throwIfAborted(); // Check for cancellation on each chunk.
        const chunkText = chunk.text;
        if (chunkText) {
          aggregatedResponseText += chunkText;
          onChunk(chunkText);
        }
      }

      // Perform a final, clean parse of the entire aggregated response
      const parsedResponse = parseFinalResponse(aggregatedResponseText);
      return {
        ...parsedResponse,
        rawMarkdown: aggregatedResponseText,
      };

    } catch (error: any) {
      // Handle 404 (Not Found) or 429 (Quota Exceeded)
      if (
        error?.code === 404 || error?.status === 404 || error?.message?.includes('404') || error?.message?.includes('not found') ||
        error?.code === 429 || error?.status === 429 || error?.message?.includes('429') || error?.message?.includes('quota')
      ) {
        console.warn(`Model ${currentModel} failed (404/429). Switching to next fallback.`);
        currentModelIndex++; // Move to next model
        attempts = 0; // Reset retry attempts for the new model
        continue;
      }

      attempts++;

      // Check for 503 or overloaded message
      const isOverloaded =
        error?.message?.includes('503') ||
        error?.message?.includes('overloaded') ||
        error?.code === 503;

      if (isOverloaded && attempts <= maxRetries) {
        console.warn(`Gemini API overloaded. Retrying attempt ${attempts}/${maxRetries} in ${attempts * 2}s...`);
        await new Promise(resolve => setTimeout(resolve, attempts * 2000));
        continue;
      }

      // If it's an AbortError, re-throw it so the caller can handle it.
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }

      // If we've run out of retries or it's a different error, move to next model as a last resort
      if (attempts > maxRetries) {
        console.warn(`Max retries exceeded for ${currentModel}. Switching to next fallback.`);
        currentModelIndex++;
        attempts = 0;
        continue;
      }

      console.error("Error calling Gemini API:", error);
      // If this was the last model, throw the error
      if (currentModelIndex === uniqueModels.length - 1) {
        if (error instanceof Error) {
          throw new Error(`An error occurred while generating code: ${error.message}`);
        }
        throw new Error("An unknown error occurred while generating code.");
      }
      // Otherwise try next model
      currentModelIndex++;
    }
  }
  throw new Error("All models failed to generate content.");
}

const DESIGN_CRITIQUE_PROMPT = `You are an expert UI/UX designer and accessibility specialist named "CritiqueBot".
Your task is to analyze the provided web project files (HTML and CSS) and provide a detailed, constructive critique.

Your analysis should cover the following areas:
1.  **Layout & Composition:** Is the layout balanced? Is there a clear visual hierarchy? Is the spacing (margins, padding) consistent and effective?
2.  **Typography:** Are the font choices appropriate? Is the font size and line height readable? Is there sufficient contrast between text and background?
3.  **Color Palette:** Is the color scheme harmonious? Does it support the brand/purpose of the site? Is color contrast sufficient for accessibility (WCAG AA standards)?
4.  **Accessibility (a11y):** Are semantic HTML tags used correctly? Do images have \`alt\` attributes? Are interactive elements keyboard-navigable? Are ARIA roles used where necessary?

Format your response in Markdown. Use headings, bullet points, and code snippets to make your feedback clear, concise, and actionable. Be encouraging and professional. Start your response with a brief, overall impression.
Do not suggest any code changes in a code block, only provide feedback.`;


export async function generateCritique(currentFiles: ProjectFile[]): Promise<string> {
  try {
    const promptContent = `
      Project Files:
      ${JSON.stringify(currentFiles.map(f => ({ name: f.name, content: f.content })), null, 2)}
    `;

    try {
      const response = await getAIClient().models.generateContent({
        model: 'gemini-2.5-flash',
        contents: promptContent,
        config: {
          systemInstruction: DESIGN_CRITIQUE_PROMPT,
          temperature: 0.5,
        },
      });
      return response.text;
    } catch (e: any) {
      // User requested ONLY flash, no fallback logic desired for different models, just re-throw
      throw e;
    }
  } catch (error) {
    console.error("Error calling Gemini API for critique:", error);
    if (error instanceof Error) {
      throw new Error(`An error occurred while generating critique: ${error.message}`);
    }
    throw new Error("An unknown error occurred while generating critique.");
  }
}

export async function generateProjectTitle(prompt: string): Promise<string | null> {
  try {
    const systemPrompt = `You are a helpful assistant. Generate a short, concise, and descriptive title (max 5 words) for a coding project based on this user request. Return ONLY the title, no quotes or extra text.`;

    const response = await getAIClient().models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
      },
    });

    return response.text.trim();
  } catch (error) {
    console.error("Error generating project title:", error);
    return null;
  }
}