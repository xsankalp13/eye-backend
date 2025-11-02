import { HfInference } from '@huggingface/inference'; 
import dotenv from 'dotenv';

dotenv.config();

const hf = new HfInference(process.env.HF_API_TOKEN);

const MODEL_NAME = 'sentence-transformers/all-distilroberta-v1';

export class EmbeddingService {
  
  /**
   * Creates an embedding vector from a string of text using Hugging Face.
   * @param {string} text - The text to vectorize.
   * @returns {Promise<number[]>} The 768-dimension embedding vector.
   */
  static async getEmbedding(text) {
    try {
      const output = await hf.featureExtraction({
        model: MODEL_NAME,
        inputs: text 
      });

      // --- CORRECTED LOGIC ---
      // The log shows the output is a single flat array: [0.1, 0.2, ...]
      // We just need to check that it's an array and its first item is a number.
      if (Array.isArray(output) && typeof output[0] === 'number') {
        return output; // The output *is* the vector
      } else {
        // This will catch if it's nested or not an array
        console.error("Unexpected output structure from HF:", output);
        throw new Error("Could not parse embedding from Hugging Face.");
      }

    } catch (error) {
      console.error("Error in Hugging Face EmbeddingService:", error);
      throw new Error("Failed to generate embedding from Hugging Face.");
    }
  }
}