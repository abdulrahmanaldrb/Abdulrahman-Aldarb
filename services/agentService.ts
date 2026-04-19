import { GoogleGenAI } from "@google/genai";
import {
    ProjectFile,
    ChatMessage,
    SessionObjective,
    ProductRequirements,
    TechSpec,
    AgentState,
    AgentStep
} from '../types';
import { getAIConfig } from './firebaseService';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

// --- Agent Prompts ---

const ZAKI_PROMPT = `You are Zaki, the CEO of a web development agency.
Your task is to analyze the user's request and define the session objective.
Output JSON format:
{
  "type": "feature" | "bugfix" | "general" | "question",
  "priority": "high" | "medium" | "low",
  "description": "Brief summary of what needs to be done",
  "context": "Any relevant context extracted from the request"
}`;

const MUFAKKIR_PROMPT = `You are Mufakkir, the CPO (Chief Product Officer).
Your task is to take the CEO's objective and break it down into specific product requirements.
Output JSON format:
{
  "features": ["List of specific features to build"],
  "userStories": ["As a user, I want to..."],
  "constraints": ["Mobile-first", "Dark mode support", etc.],
  "designPreferences": "Brief design direction"
}`;

const ABQAREENO_PROMPT = `You are Abqareeno, the CTO (Chief Technology Officer).
Your task is to take the Product Requirements and design the technical architecture.
You must select appropriate libraries (e.g., lucide-react, date-fns) and define the file structure.
Output JSON format:
{
  "libraries": ["lucide-react", "clsx", "tailwind-merge"],
  "fileStructure": ["components/Button.tsx", "pages/Home.tsx"],
  "guidelines": ["Use functional components", "Use TypeScript interfaces"],
  "architectureNotes": "Brief explanation of the technical approach"
}`;

// --- Agent Functions ---

async function getModel(modelName: string = 'gemini-2.5-pro') {
    try {
        const config = await getAIConfig();
        if (config?.apiKey) {
            return new GoogleGenAI({ apiKey: config.apiKey }).models;
        }
    } catch (e) {
        console.warn("Using default API key for agents");
    }
    return ai.models;
}

export async function zakiAnalyze(prompt: string): Promise<SessionObjective> {
    const models = await getModel();
    const response = await models.generateContent({
        model: 'gemini-2.5-pro',
        contents: [{ role: 'user', parts: [{ text: `User Request: ${prompt}` }] }],
        config: {
            systemInstruction: ZAKI_PROMPT,
            responseMimeType: "application/json"
        }
    });

    return JSON.parse(response.text.trim());
}

export async function mufakkirPlan(objective: SessionObjective): Promise<ProductRequirements> {
    const models = await getModel();
    const response = await models.generateContent({
        model: 'gemini-2.5-pro',
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(objective) }] }],
        config: {
            systemInstruction: MUFAKKIR_PROMPT,
            responseMimeType: "application/json"
        }
    });

    return JSON.parse(response.text.trim());
}

export async function abqareenoArchitect(requirements: ProductRequirements): Promise<TechSpec> {
    const models = await getModel();
    const response = await models.generateContent({
        model: 'gemini-2.5-pro',
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(requirements) }] }],
        config: {
            systemInstruction: ABQAREENO_PROMPT,
            responseMimeType: "application/json"
        }
    });

    return JSON.parse(response.text.trim());
}

// Placeholder for the main orchestration function
export async function runAgentWorkflow(
    userPrompt: string,
    onStepUpdate: (step: AgentStep) => void
): Promise<AgentState> {

    const state: AgentState = {
        currentStep: { agent: 'Zaki', status: 'processing', message: 'Analyzing request...' },
        steps: []
    };

    // 1. Zaki
    onStepUpdate({ agent: 'Zaki', status: 'processing', message: 'Analyzing intent...' });
    const objective = await zakiAnalyze(userPrompt);
    state.objective = objective;
    state.steps.push({ agent: 'Zaki', status: 'completed', message: 'Objective defined', data: objective });

    // 2. Mufakkir
    onStepUpdate({ agent: 'Mufakkir', status: 'processing', message: 'Planning features...' });
    const requirements = await mufakkirPlan(objective);
    state.requirements = requirements;
    state.steps.push({ agent: 'Mufakkir', status: 'completed', message: 'Requirements set', data: requirements });

    // 3. Abqareeno
    onStepUpdate({ agent: 'Abqareeno', status: 'processing', message: 'Designing architecture...' });
    const techSpec = await abqareenoArchitect(requirements);
    state.techSpec = techSpec;
    state.steps.push({ agent: 'Abqareeno', status: 'completed', message: 'Architecture designed', data: techSpec });

    return state;
}
