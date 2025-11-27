
import React, { useState, useEffect } from 'react';
import { AppState, Project, Segment, ArtStyle, AspectRatio, ART_STYLES } from './types';
import { parseSRT, analyzeProjectCharacters, analyzeProjectScenes, analyzeProjectVideoPrompts, generateImage, generateVideo, dataURLtoBlob } from './services/geminiService';
import { exportToJianying } from './services/jianyingService';
import { fileFileSystem } from './services/fileSystemService';
import { SegmentCard } from './components/SegmentCard';
import { ProjectCard } from './components/ProjectCard';
import { Button } from './components/Button';
import { GeneralSettingsModal } from './components/GeneralSettingsModal';
import { CreateProjectModal } from './components/CreateProjectModal';
import { CharacterChip } from './components/CharacterChip';
import { CharacterDetailModal } from './components/CharacterDetailModal';
import { ModelManagementModal } from './components/ModelManagementModal';
import { LoadingOverlay } from './components/LoadingOverlay';
import { Sidebar } from './components/Sidebar';
import { Character } from './types';

// UUID generator
const generateId = () => Math.random().toString(36).substr(2, 9);

const App: React.FC = () => {
  // --- APP STATE ---
  const [appState, setAppState] = useState<AppState>(AppState.DASHBOARD);
  const [dashboardTab, setDashboardTab] = useState('home'); // 'home' | 'dubbing' | 'help'

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('novelviz_theme');
    return saved ? saved === 'dark' : true;
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem('novelviz_projects');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // UI State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingTask, setAnalyzingTask] = useState<string>(""); // "characters", "scenes", or "video_prompts"
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);

  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  
  // Modals
  const [isGeneralSettingsOpen, setIsGeneralSettingsOpen] = useState(false);
  const [isModelSettingsOpen, setIsModelSettingsOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  
  const [isCharacterModalOpen, setIsCharacterModalOpen] = useState(false);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  
  // Image Preview State
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const activeProject = projects.find(p => p.id === activeProjectId) || null;
  const selectedCharacter = activeProject && selectedCharacterId ? activeProject.characters[selectedCharacterId] : null;

  useEffect(() => {
    localStorage.setItem('novelviz_theme', isDarkMode ? 'dark' : 'light');
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('novelviz_projects', JSON.stringify(projects));
    } catch (e) { console.warn("Storage limit", e); }
  }, [projects]);

  const checkApiKey = async () => {
    // Check legacy key first
    const customKey = localStorage.getItem('novelviz_apiKey');
    if (customKey) { 
      setHasApiKey(true); 
      return; 
    }
    // Check new provider system
    const providersStr = localStorage.getItem('novelviz_model_providers');
    if (providersStr && JSON.parse(providersStr).length > 0) {
      setHasApiKey(true);
      return;
    }

    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      const has = await window.aistudio.hasSelectedApiKey();
      setHasApiKey(has);
    } else { 
      setHasApiKey(false); 
    }
  };

  useEffect(() => {
    checkApiKey();
  }, []);

  const updateActiveProject = (updater: (p: Project) => Project) => {
    if (!activeProjectId) return;
    setProjects(prev => prev.map(p => p.id === activeProjectId ? { ...updater(p), updatedAt: Date.now() } : p));
  };

  /**
   * Helper: Check if workspace is configured. If not, alert and open settings.
   */
  const checkWorkspaceReady = async (): Promise<boolean> => {
    const savedPath = localStorage.getItem('novelviz_workspace_path');
    
    // 1. Check if configured in text (persistence check)
    if (!savedPath) {
      alert("温馨提示：请先在设置中配置【本地工作目录】，以便保存生成的素材和配置。");
      setIsGeneralSettingsOpen(true);
      return false;
    }

    // 2. Check if we have the actual handle in memory (Runtime check for FS API)
    if (!fileFileSystem.hasHandle()) {
      // If we have a path string but no handle (e.g. after refresh), we must ask user to re-select
      const confirmReauth = confirm(`温馨提示：为了写入文件到本地工作目录，浏览器需要您重新授权目录访问权限。\n\n请在接下来的设置窗口中，再次点击“选择目录”。`);
      if (confirmReauth) {
        setIsGeneralSettingsOpen(true);
      }
      return false;
    }

    return true;
  };

  /**
   * Helper: Save asset to workspace
   */
  const saveAssetToWorkspace = async (folder: string, namePrefix: string, id: string, dataUrl: string) => {
    try {
       const blob = dataURLtoBlob(dataUrl);
       let ext = "png";
       if (folder === "videos") ext = "mp4";
       if (dataUrl.startsWith("http")) { 
          // Remote URL (video)
          const resp = await fetch(dataUrl);
          const blobRemote = await resp.blob();
          await fileFileSystem.saveFile(folder, `${namePrefix}_${id}.${ext}`, blobRemote);
       } else {
          // Base64
          await fileFileSystem.saveFile(folder, `${namePrefix}_${id}.${ext}`, blob);
       }
    } catch (e) {
       console.error("Save to workspace failed", e);
    }
  };

  /**
   * Helper: Save Project Config
   */
  const saveProjectConfig = async (project: Project) => {
      try {
          await fileFileSystem.saveText(`${project.title}_project.json`, JSON.stringify(project, null, 2));
      } catch (e) {
          console.error("Save config failed", e);
      }
  };


  // --- NEW CREATE FLOW (No Analysis) ---
  const handleCreateProject = (
    title: string, 
    srtContent: string, 
    audioFile: File | null, 
    style: ArtStyle, 
    customPrompt: string, 
    defaultAspectRatio: AspectRatio
  ) => {
    setIsCreateModalOpen(false);
    setErrorMsg(null);

    try {
      // 1. Parse SRT
      const srtSegments = parseSRT(srtContent);
      if (srtSegments.length === 0) throw new Error("无法解析 SRT 文件或文件为空。");

      // 2. Audio
      let audioUrl = audioFile ? URL.createObjectURL(audioFile) : undefined;
      let audioFileName = audioFile ? audioFile.name : undefined;

      // 3. Create Segments (Initialize subSegments)
      const normalizedSegments: Segment[] = srtSegments.map((raw, index) => ({
        id: `seg_${generateId()}`,
        order: index,
        text: raw.text,
        subSegments: [{
          id: `sub_${generateId()}`,
          text: raw.text,
          startTime: raw.startTime,
          endTime: raw.endTime
        }],
        startTime: raw.startTime,
        endTime: raw.endTime,
        summary: "",
        videoPrompt: "", // Initialize empty
        characterIds: [], 
        isGeneratingScene: false,
        isGeneratingVideo: false
      }));

      const newProject: Project = {
        id: `proj_${generateId()}`,
        title: title,
        excerpt: srtContent.substring(0, 100) + "...",
        fullText: srtContent,
        audioUrl,
        audioFileName,
        segments: normalizedSegments,
        characters: {},
        styleKey: style.key,
        customStylePrompt: customPrompt,
        defaultAspectRatio,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      setProjects(prev => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setAppState(AppState.PROJECT_VIEW);

    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  // --- AI ANALYSIS ACTIONS ---

  const handleAnalyzeCharacters = async () => {
    if (!activeProject) return;
    setIsAnalyzing(true);
    setAnalysisProgress(10); // Start progress
    setAnalyzingTask("正在深入阅读剧本，提取角色特征...");

    try {
      // Simulate progress for the single request
      const progressTimer = setInterval(() => {
        setAnalysisProgress(prev => Math.min(prev + 5, 90));
      }, 500);

      const chars = await analyzeProjectCharacters(activeProject.segments);
      
      clearInterval(progressTimer);
      setAnalysisProgress(100);

      // Update Project Characters
      const charMap: Record<string, Character> = {};
      chars.forEach(c => { charMap[c.id] = c; });
      
      updateActiveProject(p => ({
        ...p,
        characters: charMap
      }));
    } catch (e: any) {
      alert("角色分析失败: " + e.message);
    } finally {
      setTimeout(() => {
        setIsAnalyzing(false);
        setAnalyzingTask("");
        setAnalysisProgress(0);
      }, 500);
    }
  };

  const handleAnalyzeScenes = async () => {
    if (!activeProject) return;
    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setAnalyzingTask("正在为每个镜头构思画面和光影...");

    try {
      // Fix: Explicitly type characterList
      const characterList = Object.values(activeProject.characters) as Character[];
      
      const sceneAnalyses = await analyzeProjectScenes(
        activeProject.segments, 
        characterList,
        (progress) => setAnalysisProgress(progress) // Callback for progress
      );
      
      updateActiveProject(p => ({
        ...p,
        segments: p.segments.map(seg => {
          const analysis = sceneAnalyses.find(a => a.id === seg.id);
          if (analysis) {
            return {
              ...seg,
              summary: analysis.summary,
              // Do NOT overwrite videoPrompt here. Keep it empty or as is.
              characterIds: analysis.characterIds
            };
          }
          return seg;
        })
      }));
    } catch (e: any) {
      alert("画面构思失败: " + e.message);
    } finally {
      setTimeout(() => {
        setIsAnalyzing(false);
        setAnalyzingTask("");
        setAnalysisProgress(0);
      }, 500);
    }
  };

  const handleAnalyzeVideoPrompts = async () => {
    if (!activeProject) return;
    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setAnalyzingTask("正在设计镜头运动和主体动态...");

    try {
      const videoPrompts = await analyzeProjectVideoPrompts(
        activeProject.segments,
        (progress) => setAnalysisProgress(progress) // Callback for progress
      );
      
      updateActiveProject(p => ({
        ...p,
        segments: p.segments.map(seg => {
          const analysis = videoPrompts.find(a => a.id === seg.id);
          if (analysis) {
            return {
              ...seg,
              videoPrompt: analysis.video_prompt
            };
          }
          return seg;
        })
      }));
    } catch (e: any) {
      alert("视频提示词构思失败: " + e.message);
    } finally {
      setTimeout(() => {
        setIsAnalyzing(false);
        setAnalyzingTask("");
        setAnalysisProgress(0);
      }, 500);
    }
  };

  // --- EXPORT TO JIANYING (DIRECT) ---
  const handleExportJianying = async () => {
    if (!activeProject) return;
    
    // 1. Check if Jianying Handle exists
    if (!fileFileSystem.hasJianyingHandle()) {
      const confirmSetup = confirm("您尚未配置【剪映草稿目录】或授权已过期。\n\n请在接下来的设置窗口中，点击“选择目录”并选中您的 JianyingPro/User/Drafts 文件夹。");
      if (confirmSetup) {
         setIsGeneralSettingsOpen(true);
      }
      return;
    }

    const jianyingHandle = fileFileSystem.getJianyingHandle();
    if (!jianyingHandle) return; // Should not happen given check above

    setIsAnalyzing(true);
    setAnalyzingTask("正在直接写入剪映草稿 (Direct Write)...");
    setAnalysisProgress(10);

    try {
      await exportToJianying(activeProject, jianyingHandle);
      
      setAnalysisProgress(100);
      alert("✅ 导出成功！\n\n草稿文件夹已创建在您的剪映目录下。请重启剪映，您的项目将出现在首页草稿列表中。");

    } catch (e: any) {
      console.error("Jianying export failed", e);
      alert("导出失败: " + e.message);
    } finally {
      setIsAnalyzing(false);
      setAnalyzingTask("");
      setAnalysisProgress(0);
    }
  };

  // --- SEGMENT ACTIONS ---

  const handleUpdateSegmentText = (segmentId: string, newText: string) => {
    updateActiveProject(p => ({
      ...p,
      segments: p.segments.map(s => {
        if (s.id === segmentId) {
            // Update main text
            const updated = { ...s, text: newText };
            // Simple sync: if line count matches subsegments, update them too
            const lines = newText.split('\n');
            if (lines.length === s.subSegments.length) {
                updated.subSegments = s.subSegments.map((sub, i) => ({ ...sub, text: lines[i] }));
            }
            return updated;
        }
        return s;
      })
    }));
  };

  const handleUpdateSegmentSummary = (segmentId: string, newSummary: string) => {
    updateActiveProject(p => ({
      ...p,
      segments: p.segments.map(s => s.id === segmentId ? { ...s, summary: newSummary } : s)
    }));
  };

  const handleUpdateSegmentVideoPrompt = (segmentId: string, newPrompt: string) => {
    updateActiveProject(p => ({
      ...p,
      segments: p.segments.map(s => s.id === segmentId ? { ...s, videoPrompt: newPrompt } : s)
    }));
  };

  const handleAddSegmentCharacter = (segmentId: string, characterId: string) => {
    if (!activeProject) return;
    updateActiveProject(p => ({
      ...p,
      segments: p.segments.map(s => {
        if (s.id === segmentId && !s.characterIds.includes(characterId)) {
          return { ...s, characterIds: [...s.characterIds, characterId] };
        }
        return s;
      })
    }));
  };

  const handleRemoveSegmentCharacter = (segmentId: string, characterId: string) => {
    if (!activeProject) return;
    updateActiveProject(p => ({
      ...p,
      segments: p.segments.map(s => {
        if (s.id === segmentId) {
          return { ...s, characterIds: s.characterIds.filter(id => id !== characterId) };
        }
        return s;
      })
    }));
  };

  const handlePreviewImage = (url: string) => {
    setPreviewImageUrl(url);
  };

  // 向上合并
  const handleMergeUp = (segmentId: string) => {
    if (!activeProject) return;

    updateActiveProject(p => {
        const newSegments = [...p.segments];
        const idx = newSegments.findIndex(s => s.id === segmentId);
        
        if (idx <= 0) return p;

        const curr = { ...newSegments[idx], subSegments: [...newSegments[idx].subSegments] };
        const prev = { ...newSegments[idx - 1], subSegments: [...newSegments[idx - 1].subSegments] };

        if (curr.subSegments.length === 0) return p;

        const unitToMove = curr.subSegments.shift(); 
        if (!unitToMove) return p;

        prev.subSegments.push(unitToMove);
        prev.text = prev.subSegments.map(s => s.text).join('\n');
        prev.endTime = prev.subSegments[prev.subSegments.length - 1].endTime;
        prev.characterIds = Array.from(new Set([...prev.characterIds, ...curr.characterIds]));
        
        curr.text = curr.subSegments.map(s => s.text).join('\n');
        if (curr.subSegments.length > 0) {
            curr.startTime = curr.subSegments[0].startTime;
        }

        newSegments[idx - 1] = prev;
        
        if (curr.subSegments.length === 0) {
            newSegments.splice(idx, 1);
        } else {
            newSegments[idx] = curr;
        }

        newSegments.forEach((s, i) => s.order = i);
        return { ...p, segments: newSegments };
    });
  };

  // 向下拆分 (Merge Down)
  const handleMergeDown = (segmentId: string) => {
    if (!activeProject) return;

    updateActiveProject(p => {
        const newSegments = [...p.segments];
        const idx = newSegments.findIndex(s => s.id === segmentId);
        
        if (idx === -1) return p;

        const curr = { ...newSegments[idx], subSegments: [...newSegments[idx].subSegments] };
        
        if (idx === newSegments.length - 1 && curr.subSegments.length <= 1) return p;

        if (curr.subSegments.length === 0) return p;

        const unitToMove = curr.subSegments.pop(); 
        if (!unitToMove) return p;

        if (idx < newSegments.length - 1) {
            const next = { ...newSegments[idx + 1], subSegments: [...newSegments[idx + 1].subSegments] };
            next.subSegments.unshift(unitToMove);
            next.text = next.subSegments.map(s => s.text).join('\n');
            next.startTime = next.subSegments[0].startTime;
            next.characterIds = Array.from(new Set([...curr.characterIds, ...next.characterIds]));
            newSegments[idx + 1] = next;
        } else {
             const newSeg: Segment = {
                 id: `seg_${generateId()}`,
                 order: idx + 1,
                 text: unitToMove.text,
                 subSegments: [unitToMove],
                 startTime: unitToMove.startTime,
                 endTime: unitToMove.endTime,
                 summary: "",
                 videoPrompt: "",
                 characterIds: [],
                 isGeneratingScene: false,
                 isGeneratingVideo: false
             };
             newSegments.push(newSeg);
        }

        curr.text = curr.subSegments.map(s => s.text).join('\n');
        if (curr.subSegments.length > 0) {
            curr.endTime = curr.subSegments[curr.subSegments.length - 1].endTime;
        }

        if (curr.subSegments.length === 0) {
            newSegments.splice(idx, 1);
        } else {
            newSegments[idx] = curr;
        }

        newSegments.forEach((s, i) => s.order = i);
        return { ...p, segments: newSegments };
    });
  };

  // --- GENERATION HANDLERS ---
  const handleGenerateScene = async (segmentId: string, includeCharacters: boolean) => {
    if (!activeProject) return;
    
    // Check Workspace First
    if (!await checkWorkspaceReady()) return;

    updateActiveProject(p => ({
      ...p,
      segments: p.segments.map(s => s.id === segmentId ? { ...s, isGeneratingScene: true } : s)
    }));

    const segment = activeProject.segments.find(s => s.id === segmentId);
    if (!segment) return;

    try {
      let referenceImages: string[] = [];
      let charPromptAddendum = "";
      if (includeCharacters) {
        const segmentChars = segment.characterIds.map(id => activeProject.characters[id]).filter(c => c && c.avatarUrl);
        referenceImages = segmentChars.map(c => c.avatarUrl as string);
        if (referenceImages.length > 0) charPromptAddendum = " The scene accurately features the characters from the provided reference images.";
      }

      // Fix: Ensure ART_STYLES is imported and used
      const projectStyle = ART_STYLES.find(s => s.key === activeProject.styleKey);
      const stylePrompt = projectStyle?.key === 'custom' ? activeProject.customStylePrompt : projectStyle?.prompt;
      
      // Use the potentially edited summary
      const visualPrompt = (segment.summary || segment.text) + charPromptAddendum;
      const ratio = activeProject.defaultAspectRatio || "16:9";

      const imageUrl = await generateImage(visualPrompt, stylePrompt || '', ratio, referenceImages);
      
      // Update State
      updateActiveProject(p => {
        const nextProj = {
          ...p,
          segments: p.segments.map(s => s.id === segmentId ? { ...s, isGeneratingScene: false, sceneImageUrl: imageUrl } : s)
        };
        // Save config
        saveProjectConfig(nextProj);
        return nextProj;
      });

      // Save File to Workspace
      await saveAssetToWorkspace('images', activeProject.title, segmentId, imageUrl);

    } catch (err: any) {
      console.error(err);
      alert("场景生成失败: " + err.message);
      updateActiveProject(p => ({ ...p, segments: p.segments.map(s => s.id === segmentId ? { ...s, isGeneratingScene: false } : s) }));
    }
  };

  const handleGenerateVideo = async (segmentId: string) => {
    if (!activeProject) return;

    // Check Workspace First
    if (!await checkWorkspaceReady()) return;

    const segment = activeProject.segments.find(s => s.id === segmentId);
    if (!segment) return;
    
    // FIX: Enforce Image-to-Video logic
    if (!segment.sceneImageUrl) {
        alert("无法生成视频：请先生成该分镜的画面（图片）。\n\n当前模式为“图生视频”，必须依赖分镜图片作为参考。");
        return;
    }
    
    // Mark generating
    updateActiveProject(p => ({
        ...p,
        segments: p.segments.map(s => s.id === segmentId ? { ...s, isGeneratingVideo: true } : s)
    }));

    try {
        const prompt = segment.videoPrompt || segment.summary || segment.text;
        const ratio = activeProject.defaultAspectRatio || "16:9";
        const imageUrl = segment.sceneImageUrl;

        // Calculate Precise Duration from SRT timestamp
        let duration = 4; // Default
        if (segment.startTime !== undefined && segment.endTime !== undefined) {
             duration = segment.endTime - segment.startTime;
             // Clamp for API safety, but try to respect the actual duration
             // API usually supports ~1.2s to ~12s
             duration = Math.max(1.5, Math.min(12, duration));
        }

        const videoUrl = await generateVideo(prompt, ratio, imageUrl, duration);

        // Update State
        updateActiveProject(p => {
             const nextProj = {
                ...p,
                segments: p.segments.map(s => s.id === segmentId ? { ...s, isGeneratingVideo: false, sceneVideoUrl: videoUrl } : s)
            };
            saveProjectConfig(nextProj);
            return nextProj;
        });

        // Save Video to Workspace
        await saveAssetToWorkspace('videos', activeProject.title, segmentId, videoUrl);

    } catch (err: any) {
        console.error("Video generation failed", err);
        alert(`视频生成失败: ${err.message}`);
    } finally {
        updateActiveProject(p => ({
            ...p,
            segments: p.segments.map(s => s.id === segmentId ? { ...s, isGeneratingVideo: false } : s)
        }));
    }
  };

  // --- BATCH GENERATION ---
  const handleBatchGenerateImages = async () => {
    if (!activeProject) return;
    
    // Check Workspace First
    if (!await checkWorkspaceReady()) return;

    // 允许使用 summary 或 text 作为提示词来源 (Allow text fallback)
    const targets = activeProject.segments.filter(s => !s.sceneImageUrl && (s.summary || s.text));
    
    if (targets.length === 0) {
        alert("所有分镜都已生成画面。如需重新生成，请手动点击单个卡片。");
        return;
    }

    if (!confirm(`即将为 ${targets.length} 个分镜生成画面，这可能需要一些时间。是否继续？`)) return;

    try {
        setIsAnalyzing(true);
        setAnalyzingTask("正在批量绘制分镜画面...");
        setAnalysisProgress(0);

        const BATCH_SIZE = 3; 
        let completed = 0;

        for (let i = 0; i < targets.length; i += BATCH_SIZE) {
            const batch = targets.slice(i, i + BATCH_SIZE);
            
            await Promise.all(batch.map(async (seg) => {
                updateActiveProject(p => ({
                   ...p,
                   segments: p.segments.map(s => s.id === seg.id ? { ...s, isGeneratingScene: true } : s)
                }));

                try {
                   let referenceImages: string[] = [];
                   let charPromptAddendum = "";
                   if (true) {
                     const segmentChars = seg.characterIds.map(id => activeProject.characters[id]).filter(c => c && c.avatarUrl);
                     referenceImages = segmentChars.map(c => c.avatarUrl as string);
                     if (referenceImages.length > 0) charPromptAddendum = " The scene accurately features the characters from the provided reference images.";
                   }

                   const projectStyle = ART_STYLES.find(s => s.key === activeProject.styleKey);
                   const stylePrompt = projectStyle?.key === 'custom' ? activeProject.customStylePrompt : projectStyle?.prompt;
                   
                   // Use summary or fallback to text
                   const visualPrompt = (seg.summary || seg.text) + charPromptAddendum;
                   const ratio = activeProject.defaultAspectRatio || "16:9";

                   const imageUrl = await generateImage(visualPrompt, stylePrompt || '', ratio, referenceImages);

                   // Update State
                   updateActiveProject(p => {
                     const nextProj = {
                       ...p,
                       segments: p.segments.map(s => s.id === seg.id ? { ...s, isGeneratingScene: false, sceneImageUrl: imageUrl } : s)
                     };
                     saveProjectConfig(nextProj);
                     return nextProj;
                   });

                   // Save
                   await saveAssetToWorkspace('images', activeProject.title, seg.id, imageUrl);

                } catch (err) {
                   console.error(`Failed to generate image for segment ${seg.id}`, err);
                   updateActiveProject(p => ({
                     ...p,
                     segments: p.segments.map(s => s.id === seg.id ? { ...s, isGeneratingScene: false } : s)
                   }));
                }
            }));

            completed += batch.length;
            setAnalysisProgress(Math.round((completed / targets.length) * 100));
        }
    } finally {
        setIsAnalyzing(false);
        setAnalyzingTask("");
    }
  };

  const handleBatchGenerateVideos = async () => {
    if (!activeProject) return;

    // Check Workspace First
    if (!await checkWorkspaceReady()) return;

    // Filter segments:
    // 1. No video yet
    // 2. MUST have sceneImageUrl (I2V Requirement)
    // 3. Has text/summary/prompt
    const targets = activeProject.segments.filter(s => 
      !s.sceneVideoUrl && 
      s.sceneImageUrl && 
      (s.videoPrompt || s.summary || s.text)
    );

    if (targets.length === 0) {
        // Provide specific feedback about missing images
        const missingImagesCount = activeProject.segments.filter(s => !s.sceneVideoUrl && !s.sceneImageUrl).length;
        if (missingImagesCount > 0) {
             alert(`无可生成的视频任务。\n注意：有 ${missingImagesCount} 个分镜尚未生成图片。\n\n根据规则，必须先生成分镜图才能生成视频 (图生视频)。请先点击“批量生成画面”。`);
        } else {
             alert("所有符合条件（已生成图片）的分镜都已包含视频。");
        }
        return;
    }

    if (!confirm(`即将为 ${targets.length} 个已生成图片的分镜生成视频。视频生成非常耗时且消耗资源，是否继续？`)) return;

    setIsAnalyzing(true);
    setAnalyzingTask("正在批量生成视频 (Seedance)...");
    setAnalysisProgress(0);

    try {
        let completed = 0;
        let abortBatch = false; // Flag to stop batch

        // Process Sequentially (1 by 1) because video generation is heavy/expensive
        for (const seg of targets) {
            if (abortBatch) break;

            updateActiveProject(p => ({
                ...p,
                segments: p.segments.map(s => s.id === seg.id ? { ...s, isGeneratingVideo: true } : s)
            }));

            try {
                const prompt = seg.videoPrompt || seg.summary || seg.text;
                const ratio = activeProject.defaultAspectRatio || "16:9";
                const imageUrl = seg.sceneImageUrl;

                // Calculate Precise Duration
                let duration = 4; 
                if (seg.startTime !== undefined && seg.endTime !== undefined) {
                     duration = seg.endTime - seg.startTime;
                     duration = Math.max(1.5, Math.min(12, duration));
                }

                // imageUrl is guaranteed by filter above
                const videoUrl = await generateVideo(prompt, ratio, imageUrl, duration);

                // Update State
                updateActiveProject(p => {
                    const nextProj = {
                        ...p,
                        segments: p.segments.map(s => s.id === seg.id ? { ...s, isGeneratingVideo: false, sceneVideoUrl: videoUrl } : s)
                    };
                    saveProjectConfig(nextProj);
                    return nextProj;
                });

                // Save
                await saveAssetToWorkspace('videos', activeProject.title, seg.id, videoUrl);

            } catch (err: any) {
                console.error(`Video generation failed for segment ${seg.id}`, err);
                 updateActiveProject(p => ({
                    ...p,
                    segments: p.segments.map(s => s.id === seg.id ? { ...s, isGeneratingVideo: false } : s)
                }));

                // Stop if API key is missing to avoid spamming alerts
                if (err.message && (err.message.includes("API Key") || err.message.includes("401"))) {
                    alert(`批量生成中止: ${err.message}`);
                    abortBatch = true;
                }
            }

            completed++;
            setAnalysisProgress(Math.round((completed / targets.length) * 100));
        }
    } finally {
        setIsAnalyzing(false);
        setAnalyzingTask("");
    }
  };

  const handleGenerateGlobalAvatar = async (characterId: string, customPrompt: string, aspectRatio: AspectRatio) => {
    if (!activeProject || activeProject.characters[characterId]?.isGenerating) return;
    
    // Check workspace here too if we want to save avatars
    // For now, only optional
    if (!await checkWorkspaceReady()) return;

    updateActiveProject(p => ({
      ...p,
      characters: { ...p.characters, [characterId]: { ...p.characters[characterId], isGenerating: true, customPrompt } }
    }));
    try {
      // Fix: Ensure ART_STYLES is imported and used
      const projectStyle = ART_STYLES.find(s => s.key === activeProject.styleKey);
      const stylePrompt = projectStyle?.key === 'custom' ? activeProject.customStylePrompt : projectStyle?.prompt;
      const avatarUrl = await generateImage(customPrompt, stylePrompt || '', aspectRatio);
      
      updateActiveProject(p => {
        const nextProj = {
          ...p,
          characters: { ...p.characters, [characterId]: { ...p.characters[characterId], isGenerating: false, avatarUrl } }
        };
        saveProjectConfig(nextProj);
        return nextProj;
      });

      // Save Avatar
      await saveAssetToWorkspace('characters', activeProject.title, characterId, avatarUrl);

    } catch (err) {
      alert("头像生成失败");
      updateActiveProject(p => ({ ...p, characters: { ...p.characters, [characterId]: { ...p.characters[characterId], isGenerating: false } } }));
    }
  };

  const handleOpenCharacterModal = (id: string) => { setSelectedCharacterId(id); setIsCharacterModalOpen(true); };
  const handleDeleteProject = (id: string) => { if(confirm("确认删除?")) setProjects(p => p.filter(x => x.id !== id)); };

  // --- RENDER MAIN APP ---

  return (
    <div className={`min-h-screen font-sans transition-colors duration-300 ${isDarkMode ? 'dark bg-[#030712] text-slate-200' : 'bg-gray-50 text-gray-800'}`}>
      <GeneralSettingsModal isOpen={isGeneralSettingsOpen} onClose={() => setIsGeneralSettingsOpen(false)} />
      <CreateProjectModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onSubmit={handleCreateProject} />
      <CharacterDetailModal isOpen={isCharacterModalOpen} onClose={() => setIsCharacterModalOpen(false)} character={selectedCharacter} onGenerate={handleGenerateGlobalAvatar} />
      <ModelManagementModal isOpen={isModelSettingsOpen} onClose={() => setIsModelSettingsOpen(false)} onSave={checkApiKey} />
      
      {/* Loading Overlay */}
      <LoadingOverlay isVisible={isAnalyzing} message={analyzingTask} progress={analysisProgress} />

      {/* Image Preview Modal */}
      {previewImageUrl && (
        <div 
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="relative max-w-[95vw] max-h-[95vh] p-4" onClick={e => e.stopPropagation()}>
             <img 
                src={previewImageUrl} 
                alt="Full Preview" 
                className="max-w-full max-h-[90vh] rounded-lg shadow-2xl border border-white/10" 
             />
             <button 
               onClick={() => setPreviewImageUrl(null)}
               className="absolute -top-4 -right-4 bg-gray-800 text-white rounded-full p-2 border border-gray-600 hover:bg-gray-700 transition-colors shadow-lg"
             >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                 <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
               </svg>
             </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-[#030712]/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 h-16 flex items-center justify-between px-6 transition-colors duration-300">
          <div className="flex items-center space-x-3 cursor-pointer group" onClick={() => { setAppState(AppState.DASHBOARD); setActiveProjectId(null); }}>
            <div className="relative h-10 w-10 flex items-center justify-center">
               <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl transform rotate-3 group-hover:rotate-6 transition-transform shadow-lg shadow-indigo-500/30"></div>
               <div className="absolute inset-0 bg-white dark:bg-gray-900 rounded-xl transform -rotate-3 group-hover:-rotate-6 transition-transform border border-gray-200 dark:border-gray-700 flex items-center justify-center">
                  <svg className="w-6 h-6 text-indigo-500 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
               </div>
            </div>
            <div className="flex flex-col">
               <h1 className="font-bold text-gray-900 dark:text-white text-xl tracking-tight leading-none">
                 <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-500">九州</span>漫剧
               </h1>
               <span className="text-xs text-gray-500 font-medium tracking-widest uppercase mt-0.5">AI Storyboard</span>
            </div>
          </div>
          <div className="flex items-center space-x-3">
             <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2.5 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white bg-gray-100 dark:bg-gray-800/50 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title={isDarkMode ? "切换到亮色模式" : "切换到暗色模式"}
            >
               {isDarkMode ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
               ) : (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
               )}
            </button>
            <button 
              onClick={() => setIsGeneralSettingsOpen(true)}
              className="p-2.5 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white bg-gray-100 dark:bg-gray-800/50 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="全局设置"
            >
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
               </svg>
            </button>
            <Button variant="ghost" onClick={() => setIsModelSettingsOpen(true)} className="text-sm">模型设置</Button>
            {appState === AppState.PROJECT_VIEW && <Button variant="ghost" onClick={() => { setAppState(AppState.DASHBOARD); setActiveProjectId(null); }}>返回首页</Button>}
          </div>
      </header>
      
      <div className="flex max-w-[1920px] mx-auto min-h-[calc(100vh-4rem)]">
        {/* Sidebar - Visible only on DASHBOARD */}
        {appState === AppState.DASHBOARD && (
          <Sidebar activeTab={dashboardTab} onTabChange={setDashboardTab} />
        )}

        <main className={`flex-1 transition-all duration-300 ${appState === AppState.PROJECT_VIEW ? 'w-full' : ''}`}>
           <div className={`${appState === AppState.PROJECT_VIEW ? 'max-w-[98%] 2xl:max-w-[96%] mx-auto py-6' : 'px-8 py-10'}`}>
            {/* DASHBOARD CONTENT */}
            {appState === AppState.DASHBOARD && (
               <>
                  {/* TAB: HOME */}
                  {dashboardTab === 'home' && (
                    <div className="animate-fade-in">
                        <div className="flex justify-between mb-8"><h2 className="text-3xl font-bold text-gray-900 dark:text-white">我的漫剧项目</h2></div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                          <button onClick={() => setIsCreateModalOpen(true)} className="h-96 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-800 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 bg-gray-50 dark:bg-gray-900/20 flex flex-col items-center justify-center transition-all group">
                            <div className="h-20 w-20 rounded-full bg-white dark:bg-gray-800 shadow-md group-hover:bg-indigo-600 flex items-center justify-center mb-6 transition-colors border border-gray-200 dark:border-gray-700">
                              <svg className="w-10 h-10 text-gray-400 group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                            </div>
                            <span className="text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white font-medium text-lg">新建项目</span>
                          </button>
                          {projects.map(p => <ProjectCard key={p.id} project={p} onClick={(proj) => { setActiveProjectId(proj.id); setAppState(AppState.PROJECT_VIEW); }} onDelete={handleDeleteProject} />)}
                        </div>
                    </div>
                  )}

                  {/* TAB: DUBBING */}
                  {dashboardTab === 'dubbing' && (
                     <div className="flex flex-col items-center justify-center h-[60vh] animate-fade-in text-center">
                        <div className="w-24 h-24 bg-indigo-50 dark:bg-indigo-900/20 rounded-full flex items-center justify-center mb-6">
                            <svg className="w-12 h-12 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">AI 配音功能</h2>
                        <p className="text-gray-500 dark:text-gray-400 text-lg">此功能正在紧锣密鼓开发中，敬请期待！</p>
                     </div>
                  )}

                  {/* TAB: HELP */}
                  {dashboardTab === 'help' && (
                     <div className="max-w-3xl mx-auto mt-10 animate-fade-in">
                        <div className="bg-white dark:bg-gray-900/60 rounded-3xl shadow-xl border border-gray-200 dark:border-gray-800 p-12 text-center backdrop-blur-sm">
                           <div className="w-24 h-24 bg-green-50 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-8 border border-green-100 dark:border-green-800/50">
                              <svg className="w-12 h-12 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                           </div>
                           <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-6 tracking-tight">需要帮助？</h2>
                           <p className="text-gray-600 dark:text-gray-300 text-xl mb-10 leading-relaxed max-w-lg mx-auto">
                              如果您在使用过程中遇到任何问题，或有任何建议，欢迎通过飞书联系我们的开发团队。
                           </p>
                           <div className="inline-flex flex-col items-center bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 min-w-[300px]">
                              <span className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-5">联系方式 (飞书)</span>
                              <div className="flex space-x-8 text-lg font-bold text-gray-900 dark:text-white">
                                 <span className="flex items-center group cursor-pointer hover:text-indigo-500 transition-colors">
                                   <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full mr-3 group-hover:scale-125 transition-transform"></span>
                                   @曹佳
                                 </span>
                                 <span className="flex items-center group cursor-pointer hover:text-purple-500 transition-colors">
                                   <span className="w-2.5 h-2.5 bg-purple-500 rounded-full mr-3 group-hover:scale-125 transition-transform"></span>
                                   @曾天宠
                                 </span>
                              </div>
                           </div>
                        </div>
                     </div>
                  )}
               </>
            )}

            {/* PROJECT VIEW */}
            {appState === AppState.PROJECT_VIEW && activeProject && (
              <div className="animate-fade-in space-y-10">
                 {/* Header Info */}
                 <div className="flex justify-between items-start border-b border-gray-200 dark:border-gray-800 pb-8">
                    <div>
                       <div className="flex items-center space-x-4 mb-3">
                         <h1 className="text-4xl font-bold text-gray-900 dark:text-white">{activeProject.title}</h1>
                         {/* Export to Jianying Button */}
                         <button 
                           onClick={handleExportJianying}
                           disabled={isAnalyzing}
                           className="flex items-center space-x-1.5 px-3 py-1 bg-gradient-to-r from-gray-800 to-black hover:from-gray-700 hover:to-gray-900 text-white text-xs font-bold rounded-full shadow-lg hover:shadow-xl transition-all border border-gray-700 group"
                           title="导出到剪映草稿"
                         >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                               <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z"/>
                            </svg>
                            <span>直接导出到剪映</span>
                         </button>
                       </div>
                       <div className="flex gap-4 text-sm text-gray-500">
                          <span className="bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-md border border-gray-200 dark:border-gray-700">{activeProject.defaultAspectRatio}</span>
                          <span className="bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-md border border-gray-200 dark:border-gray-700">{activeProject.segments.length} 个分镜</span>
                          {activeProject.audioFileName && <span className="bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 px-3 py-1 rounded-md border border-green-200 dark:border-green-900/50">🎵 {activeProject.audioFileName}</span>}
                       </div>
                    </div>
                    {/* AI ACTION BAR */}
                    <div className="flex space-x-4">
                       <Button 
                         onClick={handleAnalyzeCharacters} 
                         isLoading={false} // Managed by Overlay
                         disabled={isAnalyzing}
                         icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
                       >
                         1. AI 分析角色阵容
                       </Button>
                       <Button 
                         onClick={handleAnalyzeScenes} 
                         isLoading={false} // Managed by Overlay
                         disabled={isAnalyzing}
                         variant="secondary"
                         icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
                       >
                         2. AI 构思分镜画面
                       </Button>
                       <Button 
                         onClick={handleAnalyzeVideoPrompts} 
                         isLoading={false} // Managed by Overlay
                         disabled={isAnalyzing}
                         className="bg-purple-600 hover:bg-purple-700 text-white border-purple-600 focus:ring-purple-500 shadow-purple-900/20"
                         icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>}
                       >
                         3. AI 构思视频提示词
                       </Button>
                    </div>
                 </div>

                 {/* Character Gallery */}
                 <div className="bg-white dark:bg-gray-900/40 border border-gray-200 dark:border-gray-800/50 rounded-2xl p-8 shadow-sm">
                    <h3 className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mb-6">角色阵容</h3>
                    <div className="flex flex-wrap gap-5">
                       {/* Fix: Explicitly type character in map callback */}
                       {(Object.values(activeProject.characters) as Character[]).map(c => <CharacterChip key={c.id} character={c} onClick={() => handleOpenCharacterModal(c.id)} />)}
                       {Object.keys(activeProject.characters).length === 0 && <p className="text-gray-500 text-base italic">请点击右上角“AI 分析角色阵容”提取角色。</p>}
                    </div>
                 </div>

                 {/* Storyboard - Compact List */}
                 <div className="space-y-6">
                   <div className="flex justify-between items-center mb-6">
                     <h3 className="text-2xl font-bold text-gray-900 dark:text-white">分镜故事板</h3>
                     <div className="flex space-x-3">
                       <Button 
                         onClick={handleBatchGenerateImages}
                         disabled={isAnalyzing}
                         className="text-sm bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/40"
                         icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
                       >
                         批量生成画面
                       </Button>
                       <Button 
                         onClick={handleBatchGenerateVideos}
                         disabled={isAnalyzing}
                         className="text-sm bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/40"
                         icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>}
                       >
                         批量生成视频
                       </Button>
                     </div>
                   </div>
                   
                   {activeProject.segments.map((s, i) => (
                     <SegmentCard 
                       key={s.id} segment={s} 
                       isFirst={i === 0}
                       isLast={i === activeProject.segments.length - 1}
                       projectCharacters={activeProject.characters}
                       onGenerateScene={handleGenerateScene}
                       onGenerateVideo={handleGenerateVideo}
                       onGenerateAvatar={handleOpenCharacterModal}
                       onUpdateText={handleUpdateSegmentText}
                       onUpdateSummary={handleUpdateSegmentSummary}
                       onUpdateVideoPrompt={handleUpdateSegmentVideoPrompt}
                       onMergeUp={handleMergeUp}
                       onMergeDown={handleMergeDown}
                       onAddCharacter={handleAddSegmentCharacter}
                       onRemoveCharacter={handleRemoveSegmentCharacter}
                       onPreviewImage={handlePreviewImage}
                     />
                   ))}
                 </div>
              </div>
            )}
           </div>
        </main>
      </div>
    </div>
  );
};

export default App;