import { ai, getAi } from "../lib/gemini";
import { Scene, StylePreset, Storyboard } from "../types";
import { Type } from "@google/genai";

export async function extractStyleFromImage(base64Image: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Image.split(',')[1] || base64Image
          }
        },
        {
          text: "Describe the visual style, lighting, color palette, and artistic medium of this image in a concise prompt suffix for image generation. Focus on the 'vibe' and technical aspects like camera type or art style. Keep it under 50 words."
        }
      ]
    }
  });

  return response.text || "cinematic lighting, high quality";
}

export async function generateStoryboard(prompt: string, style: StylePreset): Promise<Partial<Scene>[]> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Create a 5-scene storyboard for a video based on this prompt: "${prompt}". 
    The style is "${style.name}". 
    For each scene, provide a short description and a detailed image generation prompt that incorporates the style: ${style.promptSuffix}.
    Ensure visual consistency across all image prompts.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            timestamp: { type: Type.STRING, description: "e.g. 0:00 - 0:05" },
            description: { type: Type.STRING, description: "What happens in the scene" },
            imagePrompt: { type: Type.STRING, description: "Detailed prompt for image generation" }
          },
          required: ["timestamp", "description", "imagePrompt"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse storyboard JSON", e);
    throw new Error("Failed to generate storyboard structure.");
  }
}

export async function generateSceneImage(imagePrompt: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: [{ text: imagePrompt }],
    config: {
      imageConfig: {
        aspectRatio: "16:9"
      }
    }
  });

  const imagePart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
  if (imagePart?.inlineData?.data) {
    return `data:image/png;base64,${imagePart.inlineData.data}`;
  }
  
  throw new Error("No image data returned from Gemini.");
}

export async function generateFinalVideo(storyboard: Storyboard, style: StylePreset, onProgress: (status: string) => void): Promise<string> {
  const fullPrompt = `A cinematic video with the following scenes: ${storyboard.scenes.map(s => s.description).join(". ")}. 
  Visual style: ${style.promptSuffix}. 
  Ensure smooth transitions and consistent characters/environment throughout.`;

  onProgress("Initializing video generation...");
  
  const freshAi = getAi();
  
  let operation = await freshAi.models.generateVideos({
    model: 'veo-3.1-lite-generate-preview',
    prompt: fullPrompt,
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio: '16:9'
    }
  });

  onProgress("Video is being rendered by Veo AI (this may take 2-5 minutes)...");

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 15000));
    // Correct polling for @google/genai - using any to bypass strict type check for operation name
    operation = await freshAi.operations.get(operation.name as any);
    
    if (operation.metadata?.progressPercentage) {
      onProgress(`Rendering: ${operation.metadata.progressPercentage}% complete...`);
    }
  }

  // The response type for generateVideos is GenerateVideosResponse which has a videos array
  const response = operation.response as any;
  if (response?.videos?.[0]?.uri) {
    return response.videos[0].uri;
  }

  throw new Error("Video generation failed or returned no URI.");
}

export async function generateSeamlessVideo(storyboard: Storyboard, style: StylePreset, onProgress: (status: string) => void): Promise<string> {
  const freshAi = getAi();
  let currentVideo: any = null;

  for (let i = 0; i < storyboard.scenes.length; i++) {
    const scene = storyboard.scenes[i];
    const scenePrompt = `${scene.description}. Visual style: ${style.promptSuffix}.`;
    
    onProgress(`Generating Scene ${i + 1} of ${storyboard.scenes.length}...`);

    const generationConfig: any = {
      model: 'veo-3.1-generate-preview',
      prompt: scenePrompt,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    };

    // If it's the first scene, we can use the starting image if available
    if (i === 0 && scene.imageUrl) {
      generationConfig.image = {
        imageBytes: scene.imageUrl.split(',')[1],
        mimeType: 'image/png'
      };
    }

    // If it's not the first scene, extend the previous video
    if (i > 0 && currentVideo) {
      generationConfig.video = currentVideo;
    }

    let operation = await freshAi.models.generateVideos(generationConfig);

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 15000));
      operation = await freshAi.operations.get(operation.name as any);
      
      if (operation.metadata?.progressPercentage) {
        onProgress(`Scene ${i + 1}/${storyboard.scenes.length}: ${operation.metadata.progressPercentage}% complete...`);
      }
    }

    const response = operation.response as any;
    if (response?.videos?.[0]) {
      currentVideo = response.videos[0].video; // Store the video object for extension
      if (i === storyboard.scenes.length - 1) {
        return response.videos[0].uri; // Return the final URI
      }
    } else {
      throw new Error(`Failed to generate scene ${i + 1}`);
    }
  }

  throw new Error("Seamless video generation failed.");
}
