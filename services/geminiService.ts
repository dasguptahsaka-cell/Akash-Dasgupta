import { GoogleGenAI, Type } from "@google/genai";
import type { QuizData } from '../types';

const quizSchema = {
    type: Type.OBJECT,
    properties: {
        title: {
            type: Type.STRING,
            description: "An engaging title for the F1 quiz, like 'The Apex Predator F1 Challenge'."
        },
        mcqs: {
            type: Type.ARRAY,
            description: "An array of exactly 10 multiple-choice questions.",
            items: {
                type: Type.OBJECT,
                properties: {
                    id: { type: Type.NUMBER, description: "A unique numeric ID for the question, starting from 1." },
                    question: { type: Type.STRING, description: "The question text." },
                    options: {
                        type: Type.ARRAY,
                        description: "An array of exactly four string options for the question.",
                        items: { type: Type.STRING }
                    },
                    answer: { type: Type.STRING, description: "The correct option string from the options array." }
                },
                required: ["id", "question", "options", "answer"]
            }
        },
        shortAnswers: {
            type: Type.ARRAY,
            description: "An array of exactly 5 short-answer or fill-in-the-blank questions.",
            items: {
                type: Type.OBJECT,
                properties: {
                    id: { type: Type.NUMBER, description: "A unique numeric ID for the question, starting from 11." },
                    question: { type: Type.STRING, description: "The question text, may contain '____' for fill-in-the-blank." },
                    answer: { type: Type.STRING, description: "The correct answer string." }
                },
                required: ["id", "question", "answer"]
            }
        }
    },
    required: ["title", "mcqs", "shortAnswers"]
};

const prompt = `
Generate a comprehensive F1 quiz designed to challenge a knowledgeable fan. The quiz should be structured as follows:

1.  **Quiz Title**: Create an engaging title (e.g., 'The Apex Predator F1 Challenge' or 'F1 Legends and Lore').
2.  **Questions**: Generate exactly 15 questions in total.
3.  **Format**:
    *   10 Multiple-Choice Questions (MCQ): Each must have exactly four string options. Assign IDs 1 through 10.
    *   5 Short-Answer/Fill-in-the-Blank Questions. Assign IDs 11 through 15.
4.  **Content Scope**: The questions must cover a broad spectrum of F1 history and the modern era (from the 1950s to the current season). Include topics such as:
    *   Drivers and Champions (both classic and modern).
    *   Teams and Constructors.
    *   Iconic Circuits and Grand Prix.
    *   Technical Regulations and Innovations.
    *   Memorable moments or records.
5.  **Specific Topic Coverage (Ensure these are included)**:
    *   A question about either Ayrton Senna or Michael Schumacher.
    *   A question about a current F1 rule, like DRS or engine component penalties.
    *   A question about a less-common champion or team from the 1950s or 1960s.
    *   A question requiring the name of an F1 track in the Middle East or Asia.

The output must be a valid JSON object that strictly adheres to the provided schema. Do not include any markdown formatting like \`\`\`json or backticks in the response.
`;

export async function generateQuiz(): Promise<QuizData> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: quizSchema,
        temperature: 1.0
      },
    });

    const jsonText = response.text.trim();
    const quizData = JSON.parse(jsonText);

    if (!quizData.title || !Array.isArray(quizData.mcqs) || !Array.isArray(quizData.shortAnswers)) {
        throw new Error("Invalid quiz data structure received from API.");
    }
    
    return quizData;

  } catch (error) {
    console.error("Error generating quiz:", error);
    throw new Error("Failed to generate the F1 quiz. Please check your API key and try again.");
  }
}

export async function generateFeedback(isCorrect: boolean): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
  const prompt = `You are an enthusiastic and knowledgeable F1 quizmaster. A user just answered a question. Their answer was ${isCorrect ? 'correct' : 'incorrect'}. Provide a single, short, encouraging, F1-themed feedback sentence. For example, for a correct answer: "Great stuff, that's a podium finish for sure!". For an incorrect one: "Not quite, that's a spin on the formation lap, but you'll get it next time!". Keep it concise and varied.`;
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: { temperature: 0.9 },
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error generating feedback:", error);
    return isCorrect ? "Correct! Full points!" : "Not this time, but keep pushing!"; // Fallback
  }
}

export async function generateHint(question: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `You are a helpful F1 quizmaster. A user is stuck on a short-answer question and needs a subtle hint. Do not give away the answer, just provide a small clue.
    
    Question: "${question}"
    
    Provide one short, subtle hint.`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: { temperature: 0.7 },
        });
        return response.text.trim();
    } catch (error) {
        console.error("Error generating hint:", error);
        return "Sorry, my radio is fuzzy. Couldn't get a hint for you."; // Fallback
    }
}
