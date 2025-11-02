import {GoogleGenerativeAI} from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

export const analyzeImageByUrl = async (imageUrl) => {
    
    const prompt = `
        You are an expert image analysis engine. Your sole task is to analyze the provided image and return a 
            single, highly-detailed, nested JSON object describing it.

            Strict Rules:
            JSON Only: Your entire response must be only the raw JSON data, starting with { and ending with }. 
            Do not include markdown, explanations, or any text outside the JSON structure.

            Nested Structure: 
                Use nested JSON objects and arrays to logically group related information. This is not a flat JSON.

            Required Data Structure: 
                Generate a JSON object that follows this general structure. Populate all fields with detailed analysis 
                from the image.
                {
                "description": {
                    "main_subject": "A brief description of the primary subject.",
                    "background": "A description of the image's background. If You know the place mention it",
                    "summary": "A one-sentence overall summary of the scene.",
                    "detailed_description": "A detailed, multi-sentence paragraph describing the entire scene, 
                                            including the subject's clothing (e.g., 'saree', 'lehenga', 'jeans', 'jacket'), 
                                            the environment, and any actions."
                },
                "attributes": {
                    "image_type": "e.g., 'photograph', 'illustration', '3d_render'",
                    "image_style": "e.g., 'realistic', 'minimalist', 'abstract', 'vintage'",
                    "mood": "e.g., 'joyful', 'somber', 'energetic', 'calm'",
                    "composition": "e.g., 'rule_of_thirds', 'centered_subject', 'close_up'",
                    "lighting": "e.g., 'natural_daylight', 'studio_lighting', 'low_light'"
                },
                "colors": {
                    "palette_summary": "A brief text description of the overall color scheme.",
                    "dominant": {
                    "name": "Common name (e.g., 'Sky Blue')",
                    "hex": "Hex code (e.g., '#87CEEB')"
                    },
                    "secondary": {
                    "name": "Common name",
                    "hex": "Hex code"
                    },
                    "accent": {
                    "name": "Common name",
                    "hex": "Hex code"
                    }
                },
                "content": {
                    "text_detected": [
                    {
                        "text": "The text string found",
                        "location": "e.g., 'top-left corner'"
                    }
                    ],
                    "objects_detected": [
                    {
                        "object": "Name of the object. If the object is a known person, character, or landmark, use its specific proper name (e.g., 'Alia Bhatt') instead of a generic category (e.g., 'woman').",
                        "description": "A brief detail about this specific object",
                        "count": 1
                    }
                    ]
                },
                "keywords": [
                    "keyword1",
                    "keyword2",
                    "keyword3",
                    "keyword4",
                    "keyword5"
                ]
                }
            Analyze the image and generate the nested JSON. If a section is not applicable (e.g., no text), 
            return an empty array [] or null for the value.
        `;

    // 1.5-flash/pro can accept image URLs directly!
    // This is a new part you need: an object for the image URL.
    const imagePart = {
        inlineData: {
        mimeType: "image/jpeg", // Assuming jpeg, Cloudinary URL might not specify
        data: Buffer.from(await fetch(imageUrl).then(r => r.arrayBuffer())).toString("base64")
        }
    };



    // **Correction:** The Node.js SDK doesn't natively take a URL string. 
    // We must fetch it and send the buffer. This doesn't use more *LLM* tokens,
    // just server bandwidth.
    const response = await fetch(imageUrl);
    const buffer = Buffer.from(await response.arrayBuffer());
    
    const imagePartForSDK = {
        inlineData: {
        data: buffer.toString("base64"),
        mimeType: response.headers.get('content-type') || 'image/jpeg',
        },
    };

    const result = await model.generateContent([prompt, imagePartForSDK]);
    const responseText = result.response.text();
    
    // Clean and parse the JSON
    try {
        const cleanedText = responseText.replace(/```json\n/g, '').replace(/\n```/g, '').trim();
        const jsonData = JSON.parse(cleanedText);
        return jsonData;
    } catch (e) {
        console.error("Failed to parse JSON from Gemini:", e);
        throw new Error("Failed to get valid JSON from AI analysis.");
    }

};