import { adminUpdateAIConfig } from './services/firebaseService';
import { SYSTEM_PROMPT } from './constants';

const updateConfig = async () => {
    console.log("Updating AI Config...");
    try {
        await adminUpdateAIConfig({ systemPrompt: SYSTEM_PROMPT });
        console.log("Successfully updated AI System Prompt in Firestore!");
    } catch (error) {
        console.error("Error updating config:", error);
    }
};

// We need to execute this. Since we can't easily run a standalone TS file with imports in this environment without a bundler,
// we will rely on the user to run this or we can try to inject it into the app temporarily.
// However, the best way for the Agent to do this is to create a temporary component that runs this on mount.
