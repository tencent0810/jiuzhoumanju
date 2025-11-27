import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AnalysisResult, AspectRatio, Character, Segment, ModelProvider } from "../types";

// Helper to get safe API Key from process.env
const getEnvApiKey = () => {
  try {
    // This try-catch block handles cases where process is not defined (ReferenceError)
    // or properly accesses the injected variable if the bundler replaces it.
    return process.env.API_KEY;
  } catch (e) {
    return undefined;
  }
};

// Helper to get client
const getClient = () => {
  let apiKey = "";
  let baseUrl: string | undefined = undefined;

  // 1. Try New Provider System
  try {
    const providersStr = localStorage.getItem('novelviz_model_providers');
    if (providersStr) {
      const providers: ModelProvider[] = JSON.parse(providersStr);
      const active = providers.find(p => p.isActive);
      if (active) {
        apiKey = active.apiKey;
        if (active.baseUrl) baseUrl = active.baseUrl;
      }
    }
  } catch (e) {
    console.warn("Failed to load model providers", e);
  }

  // 2. Fallback to Legacy System / Env
  if (!apiKey) {
    const customApiKey = localStorage.getItem('novelviz_apiKey');
    apiKey = customApiKey || getEnvApiKey() || "";
    
    const customBaseUrl = localStorage.getItem('novelviz_baseUrl');
    if (customBaseUrl) baseUrl = customBaseUrl;
  }

  if (!apiKey) {
    throw new Error("缺少 API Key。请在右上角[模型管理]中配置 Key。");
  }

  const options: any = { apiKey };
  
  // Clean baseUrl: Remove trailing slash and /v1 suffix if present
  if (baseUrl) {
    options.baseUrl = baseUrl.replace(/\/$/, ""); 
  }

  return new GoogleGenAI(options);
};

// Helper to get raw config for direct HTTP calls
export const getApiConfig = () => {
  let apiKey = "";
  let baseUrl = "https://www.dmxapi.cn";

  // 1. Try New Provider System
  try {
    const providersStr = localStorage.getItem('novelviz_model_providers');
    if (providersStr) {
      const providers: ModelProvider[] = JSON.parse(providersStr);
      const active = providers.find(p => p.isActive);
      if (active) {
        apiKey = active.apiKey;
        if (active.baseUrl) baseUrl = active.baseUrl;
      }
    }
  } catch(e) {
    console.warn("Failed to parse providers", e);
  }

  // 2. Fallback to Legacy System
  if (!apiKey) {
    apiKey = localStorage.getItem('novelviz_apiKey') || "";
    const legacyUrl = localStorage.getItem('novelviz_baseUrl');
    if (legacyUrl) baseUrl = legacyUrl;
  }

  // 3. Fallback to environment variable
  if (!apiKey) {
     const envKey = getEnvApiKey();
     if (envKey) apiKey = envKey;
  }

  // Ensure baseUrl doesn't end with slash
  baseUrl = baseUrl.replace(/\/$/, "");

  return { apiKey, baseUrl };
};

export const testConnection = async (apiKey: string, baseUrl: string): Promise<boolean> => {
  try {
    const options: any = { apiKey };
    if (baseUrl) options.baseUrl = baseUrl;
    const ai = new GoogleGenAI(options);
    await ai.models.generateContent({
      model: "gemini-2.5-flash", // Use fast model for test
      contents: "Hello, this is a connection test.",
    });
    return true;
  } catch (error) {
    console.error("Connection test failed:", error);
    throw error;
  }
};

const cleanBase64 = (dataUrl: string) => {
  return dataUrl.split(',')[1] || dataUrl;
};

// Helper to convert base64 data URL to Blob for Image-to-Video
export const dataURLtoBlob = (dataurl: string): Blob => {
  try {
    if (!dataurl || typeof dataurl !== 'string') throw new Error("Invalid data URL");
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  } catch (e) {
    console.error("Blob conversion failed", e);
    return new Blob([], { type: 'application/octet-stream' });
  }
};

const cleanJson = (text: string): string => {
  if (!text) return "[]";
  let cleaned = text.replace(/^```(json)?/i, '').replace(/```$/, '');
  return cleaned.trim();
};

/**
 * Parse SRT content into structured segments (Robust Version)
 */
export const parseSRT = (srtContent: string) => {
  const normalized = srtContent
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
    
  const lines = normalized.split('\n');
  const segments = [];
  
  const timeLineRegex = /(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})/;

  const timeToSeconds = (timeStr: string) => {
    if (!timeStr) return 0;
    const parts = timeStr.trim().replace(',', '.').split(':');
    if (parts.length < 3) return 0;
    const h = parseFloat(parts[0]);
    const m = parseFloat(parts[1]);
    const s = parseFloat(parts[2]);
    return h * 3600 + m * 60 + s;
  };

  let currentSegment: any = null;
  let bufferText: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const timeMatch = line.match(timeLineRegex);

    if (timeMatch) {
      if (currentSegment) {
        currentSegment.text = bufferText.join(' ').replace(/<[^>]*>/g, '').trim();
        if (currentSegment.text) segments.push(currentSegment);
      }
      currentSegment = {
        index: segments.length + 1,
        startTime: timeToSeconds(timeMatch[1]),
        endTime: timeToSeconds(timeMatch[2]),
        text: ''
      };
      bufferText = [];
    } else {
      if (currentSegment) {
        const isIndexLine = /^\d+$/.test(line);
        let isNextTimestamp = false;
        if (i + 1 < lines.length) {
          isNextTimestamp = timeLineRegex.test(lines[i+1]);
        }
        if (!isIndexLine || !isNextTimestamp) {
          bufferText.push(line);
        }
      }
    }
  }

  if (currentSegment) {
    currentSegment.text = bufferText.join(' ').replace(/<[^>]*>/g, '').trim();
    if (currentSegment.text) segments.push(currentSegment);
  }

  return segments;
};

/**
 * 步骤 1: 仅分析角色阵容 (Analyze Characters)
 */
export const analyzeProjectCharacters = async (segments: Segment[]): Promise<Character[]> => {
  const ai = getClient();
  const fullText = segments.map(s => s.text).join('\n');
  
  // 截取前 12000 字符避免 token 溢出，通常足够提取主要角色
  const textSample = fullText.substring(0, 12000);

  const prompt = `
    你是一位专业的选角导演。请阅读以下剧本片段，提取其中出现的所有具体角色。
    
    【输出要求】
    1. 返回一个 JSON 数组。
    2. 每个角色包含：
       - name: 角色名
       - description: 详细的**中文**外貌描写（静态肖像风格）。必须包含性别、年龄感、发型、发色、眼睛、衣着风格。**严禁**包含动作或表情。
    
    剧本片段：
    ${textSample}
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash", 
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING }
          },
          required: ["name", "description"]
        }
      }
    }
  });

  const cleanText = cleanJson(response.text || "[]");
  try {
    const chars = JSON.parse(cleanText);
    return chars.map((c: any) => ({
      ...c,
      id: Math.random().toString(36).substr(2, 9)
    }));
  } catch (e) {
    console.error("Character parsing failed", e);
    return [];
  }
};

/**
 * 步骤 2: 仅分析分镜画面 (Analyze Scenes) - 并行批处理版本
 */
export const analyzeProjectScenes = async (
  segments: Segment[], 
  knownCharacters: Character[],
  onProgress?: (progress: number) => void
): Promise<{id: string, summary: string, characterIds: string[]}[]> => {
  const ai = getClient();
  const BATCH_SIZE = 5; 
  const totalSegments = segments.length;
  
  const charListStr = knownCharacters.map(c => `${c.name} (${c.description.substring(0, 20)}...)`).join('\n');

  if (onProgress) onProgress(1);

  const batches = [];
  for (let i = 0; i < totalSegments; i += BATCH_SIZE) {
    batches.push(segments.slice(i, i + BATCH_SIZE));
  }

  let completedBatches = 0;

  const processBatch = async (batchSegments: Segment[], batchIndex: number) => {
    const simplifiedInput = batchSegments.map(s => ({ id: s.id, text: s.text }));

    const prompt = `
      你是一位经验丰富的影视场记和 AI 视频导演。
      你的任务是根据字幕内容，为每个分镜构思画面，并**极其精准**地判断该镜头中实际出现的角色。

      【已知角色列表 (必须严格从中选择)】
      ${charListStr}

      【任务目标】
      为输入的每行字幕生成 JSON 对象：
      1. **summary**: 详细的画面绘画提示词（中文）。描述环境、光影、构图。如果字幕无实义，延续上一镜头。
      2. **character_names**: 一个字符串数组，列出该镜头中**视觉上实际在场**的角色名字。

      【角色匹配核心规则 - 必须遵守】
      1. **视觉在场原则**：只有角色应当出现在画面中时才列出。例如："他想起了妈妈" -> 画面是"他"，不要列出"妈妈"。
      2. **台词归属**：如果是某角色的台词（如"张三：你好"），张三必须在场。
      3. **代词推理**：智能解析"他/她/它"。例如上一镜是张三，这一镜说"他笑了"，则"他"就是张三。
      4. **互动推断**：如果字幕是"李四看着王五"，则李四和王五都在场。
      5. **严格匹配**：返回的名字必须与【已知角色列表】完全一致，不要使用别名或未定义的角色。

      输入字幕 (Batch ${batchIndex + 1}):
      ${JSON.stringify(simplifiedInput)}
    `;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                summary: { type: Type.STRING },
                character_names: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            }
          }
        }
      });

      const cleanText = cleanJson(response.text || "[]");
      const results = JSON.parse(cleanText);
      
      completedBatches++;
      if (onProgress) {
        const progress = Math.round((completedBatches / batches.length) * 100);
        onProgress(progress);
      }
      
      return results;
    } catch (e) {
      console.error(`Batch ${batchIndex} failed:`, e);
      return simplifiedInput.map(s => ({ id: s.id, summary: "", character_names: [] }));
    }
  };

  const batchPromises = batches.map((batch, index) => processBatch(batch, index));
  const allResultsNested = await Promise.all(batchPromises);
  const allResults = allResultsNested.flat();

  return allResults.map((res: any) => {
    const ids: string[] = [];
    if (res.character_names && Array.isArray(res.character_names)) {
      res.character_names.forEach((name: string) => {
        const char = knownCharacters.find(c => c.name.trim() === name.trim());
        if (char) ids.push(char.id);
      });
    }
    return {
      id: res.id,
      summary: res.summary || "",
      characterIds: ids
    };
  });
};

/**
 * 步骤 3: 分析视频提示词 (Analyze Video Prompts) - 并行批处理版本
 */
export const analyzeProjectVideoPrompts = async (
  segments: Segment[],
  onProgress?: (progress: number) => void
): Promise<{id: string, video_prompt: string}[]> => {
  const ai = getClient();
  const BATCH_SIZE = 5; 
  const totalSegments = segments.length;

  if (onProgress) onProgress(1);

  const batches = [];
  for (let i = 0; i < totalSegments; i += BATCH_SIZE) {
    batches.push(segments.slice(i, i + BATCH_SIZE));
  }

  let completedBatches = 0;

  const processBatch = async (batchSegments: Segment[], batchIndex: number) => {
    const simplifiedInput = batchSegments.map(s => ({ 
      id: s.id, 
      text: s.text,
      static_image_prompt: s.summary 
    }));

    const prompt = `
      你是一位顶尖的 AI 视频生成提示词专家（精通 Runway Gen-2, Sora, Kling, Veo 等模型）。
      你的任务是为小说/剧本的分镜生成**视频生成提示词 (Video Prompts)**。

      【输入资料】
      1. **分镜台词 (Subtitle)**: 当前镜头的剧情内容。
      2. **静态画面设定 (Static Image Prompt)**: 已生成的该镜头静态画面描述（包含环境、人物样貌、构图）。

      【任务目标】
      请结合“台词”和“静态画面设定”，推理出该镜头应有的**动态表现**。
      生成的视频提示词必须专注于：**镜头运动 (Camera Movement)** 和 **主体动作 (Subject Motion)**。

      【编写规则】
      1. **分离静态与动态**：不要简单重复画面描述。重点描述画面中“什么在动”以及“镜头怎么动”。
      2. **镜头语言**：必须包含专业的运镜术语（如：推镜头 Dolly in, 摇镜头 Pan,跟拍 Tracking shot, 升格 Slow motion 等）。
      3. **动作细节**：具体描述人物的微表情变化、肢体动作，或环境的动态（如：雨丝飘落、光影流转、烟雾缭绕）。
      4. **格式要求**：考虑到用户偏好中文界面，我们输出**中文描述，并在关键术语后附带英文**。
      5. **结构建议**：(镜头运动) + (主体动作) + (环境动态/氛围)。

      例如：
      输入：台词="他回过头，眼神充满恐惧"，静态画面="昏暗的巷子，一个穿着风衣的男人背影"
      输出："镜头急速推近 (Fast Dolly Zoom in) 至男人的脸部特写。男人猛然转头 (turns head suddenly)，眼神惊恐，呼吸急促。背景中昏暗的路灯闪烁 (flickering street light)，雨水在空中停滞 (rain suspended in air)。"

      输入数据 (Batch ${batchIndex + 1}):
      ${JSON.stringify(simplifiedInput)}
    `;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                video_prompt: { type: Type.STRING }
              },
              required: ["id", "video_prompt"]
            }
          }
        }
      });

      const cleanText = cleanJson(response.text || "[]");
      const results = JSON.parse(cleanText);
      
      completedBatches++;
      if (onProgress) {
        const progress = Math.round((completedBatches / batches.length) * 100);
        onProgress(progress);
      }

      return results;
    } catch (e) {
      console.error(`Video prompt batch ${batchIndex} failed`, e);
      return simplifiedInput.map(s => ({ id: s.id, video_prompt: "" }));
    }
  };

  const batchPromises = batches.map((batch, index) => processBatch(batch, index));
  const allResultsNested = await Promise.all(batchPromises);
  
  return allResultsNested.flat();
};

/**
 * Image Generation
 */
export const generateImage = async (
  prompt: string, 
  stylePrompt: string,
  aspectRatio: AspectRatio = "16:9",
  referenceImages: string[] = [] 
): Promise<string> => {
  const ai = getClient();

  try {
    const parts: any[] = [];

    referenceImages.forEach(imgUrl => {
      parts.push({
        inlineData: {
          mimeType: "image/png", 
          data: cleanBase64(imgUrl)
        }
      });
    });

    const finalPrompt = `${stylePrompt} ${prompt}`;
    parts.push({ text: finalPrompt });

    const model = "gemini-2.5-flash-image";

    const response = await ai.models.generateContent({
      model: model, 
      contents: {
        parts: parts
      },
      config: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: {
          aspectRatio: aspectRatio,
        }
      }
    });

    if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
           return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    
    throw new Error("API 未返回图像数据。可能是 Key 余额不足或提示词违规。");

  } catch (error) {
    console.error("Image generation failed:", error);
    throw error;
  }
};

/**
 * Video Generation using DMX API (Seedance)
 * Supports Image-to-Video
 */
export const generateVideo = async (
  prompt: string,
  aspectRatio: AspectRatio = "16:9",
  imageUrl?: string,
  duration: number = 4 // Accepts float seconds
): Promise<string> => {
  const { apiKey, baseUrl } = getApiConfig();
  
  if (!apiKey) throw new Error("缺少 API Key。请在模型设置中配置。");

  // STRICT REQUIREMENT: Image-to-Video only
  if (!imageUrl) {
     throw new Error("必须提供参考图片才能生成视频 (Image-to-Video)。此模式不支持纯文本生成。");
  }

  // Calculate Frames
  // Formula: frames must be in range [29, 289], and satisfy 25 + 4n
  const FPS = 24;
  let targetFrames = Math.round(Math.round(duration) * FPS);
  targetFrames = Math.max(29, Math.min(289, targetFrames));
  const n = Math.round((targetFrames - 25) / 4);
  const finalFrames = 25 + 4 * n;

  const model = "doubao-seedance-1-0-pro-fast-251015";
  const fullPrompt = `${prompt} --resolution 720p --ratio ${aspectRatio} --watermark false --camerafixed false --frames ${finalFrames} --framespersecond ${FPS}`;
  const submitUrl = `${baseUrl}/v1/videos`;
  
  try {
    const formData = new FormData();
    formData.append("prompt", fullPrompt);
    formData.append("model", model);

    // Always append image for I2V
    const imageBlob = dataURLtoBlob(imageUrl);
    if (imageBlob.size === 0) throw new Error("参考图片数据无效，无法生成视频。");
    formData.append("image", imageBlob, "image.png");

    const submitResponse = await fetch(submitUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`
      },
      body: formData
    });

    if (!submitResponse.ok) {
      if (submitResponse.status === 401) {
         throw new Error("API Key 无效或未授权 (401)。请检查模型设置。");
      }
      const errorText = await submitResponse.text();
      throw new Error(`视频任务提交失败: ${submitResponse.status} ${errorText}`);
    }

    const submitResult = await submitResponse.json();
    const taskId = submitResult.id;
    
    if (!taskId) throw new Error("API 未返回任务 ID");

    // 2. Poll for Completion
    const pollUrl = `${baseUrl}/v1/videos/${taskId}`;
    let videoUrl = "";
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes max

    while (!videoUrl && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
      attempts++;

      const pollResponse = await fetch(pollUrl, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${apiKey}`
        }
      });

      if (!pollResponse.ok) continue;

      const pollResult = await pollResponse.json();
      
      if (pollResult.status === "completed") {
        videoUrl = pollResult.video_url; 
      } else if (pollResult.status === "failed") {
        throw new Error("视频生成失败 (Provider Error)");
      }
    }

    if (!videoUrl) throw new Error("视频生成超时");

    return videoUrl;

  } catch (error) {
    console.error("Generate Video Error:", error);
    throw error;
  }
};

// Deprecated function, kept empty to satisfy imports if any leftovers
export const analyzeSubtitleContent = async (segments: any[]) => { return { rawSegments: [] } };