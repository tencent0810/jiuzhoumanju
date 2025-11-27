
import { Project, Segment } from '../types';

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const MICROSECONDS_PER_SECOND = 1000000;

const fetchBlob = async (url: string): Promise<Blob> => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch ${url}`);
    return await response.blob();
  } catch (e) {
    console.warn(`Resource fetch failed: ${url}`, e);
    // Return empty blob to prevent crash, allowing partial export
    return new Blob([], { type: 'application/octet-stream' });
  }
};

const getMediaDuration = (blob: Blob, type: 'audio' | 'video' = 'audio'): Promise<number> => {
  return new Promise((resolve) => {
    const element = document.createElement(type);
    const url = URL.createObjectURL(blob);
    element.src = url;
    element.onloadedmetadata = () => {
      resolve(element.duration);
      URL.revokeObjectURL(url);
    };
    element.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
    };
  });
};

/**
 * Directly writes the project as a Jianying Draft folder to the user's disk
 */
export const exportToJianying = async (project: Project, rootHandle: FileSystemDirectoryHandle) => {
  
  // 1. Create the specific draft folder (e.g., "Draft_MyProject_TIMESTAMP")
  const draftFolderName = `${project.title}_${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const draftDir = await rootHandle.getDirectoryHandle(draftFolderName, { create: true });
  
  // 2. Create resources subfolder
  const resourceDir = await draftDir.getDirectoryHandle("resources", { create: true });

  const materials: any = {
    videos: [],
    audios: [],
    texts: [],
    transitions: [],
    effects: [],
    stickers: [],
    speeds: [] 
  };

  const tracks: any[] = [
    { type: "video", id: generateUUID(), segments: [] }, // Visuals (Main Track)
    { type: "text", id: generateUUID(), segments: [] },  // Subtitles
    { type: "audio", id: generateUUID(), segments: [] }  // Dubbing
  ];

  // --- 1. Audio Track (Global Dubbing) ---
  if (project.audioUrl) {
    try {
      const audioBlob = await fetchBlob(project.audioUrl);
      const audioFileName = project.audioFileName || "dubbing.mp3";
      
      // Write to resources
      const fileHandle = await resourceDir.getFileHandle(audioFileName, { create: true });
      // @ts-ignore
      const writable = await fileHandle.createWritable();
      await writable.write(audioBlob);
      await writable.close();
      
      // Calculate Duration
      const durationSec = await getMediaDuration(audioBlob, 'audio');
      const durationUs = Math.round(durationSec * MICROSECONDS_PER_SECOND);
      const materialId = generateUUID();

      // Note: Jianying uses absolute paths usually, but relative paths within the project folder structure 
      // often work if the Draft meta is correct. However, standard behavior for imported drafts 
      // is that resources are in the same folder.
      // We will use a relative path logic suitable for portable drafts.
      // Actually, Jianying reads the "path" field. For self-contained drafts, 
      // we point to the file name if it's in the draft root, or subdirectory.
      const localPath = `${process.platform === 'win32' ? '\\' : '/'}resources${process.platform === 'win32' ? '\\' : '/'}${audioFileName}`;

      materials.audios.push({
        id: materialId,
        type: "audio",
        path: localPath, // This might need to be absolute in some versions, but we can't know the absolute path.
                         // Strategy: We write the file. When Jianying opens a folder with draft_content.json, 
                         // it attempts to resolve paths relative to the draft folder if not absolute.
                         // We use just the filename or partial path.
        duration: durationUs,
        name: "Dubbing"
      });

      tracks[2].segments.push({
        id: generateUUID(),
        material_id: materialId,
        target_timerange: {
          start: 0,
          duration: durationUs
        },
        source_timerange: {
          start: 0,
          duration: durationUs
        }
      });
    } catch (e) {
      console.warn("Export: Failed to process audio", e);
    }
  }

  // --- 2. Visuals & Subtitles ---
  const sortedSegments = [...project.segments].sort((a, b) => (a.startTime || 0) - (b.startTime || 0));

  for (let i = 0; i < sortedSegments.length; i++) {
    const seg = sortedSegments[i];
    
    // Time calculation
    let startUs = (seg.startTime || 0) * MICROSECONDS_PER_SECOND;
    let endUs = (seg.endTime || 0) * MICROSECONDS_PER_SECOND;
    
    if (endUs <= startUs) {
       if (i < sortedSegments.length - 1 && sortedSegments[i+1].startTime) {
          endUs = (sortedSegments[i+1].startTime || 0) * MICROSECONDS_PER_SECOND;
       } else {
          endUs = startUs + 4 * MICROSECONDS_PER_SECOND;
       }
    }
    const targetDurationUs = endUs - startUs;

    // --- Visuals (Video/Image) ---
    const visualUrl = seg.sceneVideoUrl || seg.sceneImageUrl;
    
    if (visualUrl) {
       try {
         const blob = await fetchBlob(visualUrl);
         const isVideo = !!seg.sceneVideoUrl;
         const ext = isVideo ? "mp4" : "png";
         const fileName = `seg_${i}_${seg.id}.${ext}`;
         
         // Write File
         const fileHandle = await resourceDir.getFileHandle(fileName, { create: true });
         // @ts-ignore
         const writable = await fileHandle.createWritable();
         await writable.write(blob);
         await writable.close();

         const materialId = generateUUID();
         
         let sourceDurationUs = targetDurationUs; // Default for images (images have infinite duration technically)
         if (isVideo) {
             const actualDurationSec = await getMediaDuration(blob, 'video');
             sourceDurationUs = Math.round(actualDurationSec * MICROSECONDS_PER_SECOND);
         } else {
             // For images, source duration isn't strictly constrained, but we set it to target
             sourceDurationUs = 10800000000; // Large number for static image
         }

         let usedSourceDuration = sourceDurationUs;
         let extraMaterialRefs: string[] = [];

         if (isVideo) {
             // ... Speed/Trim Logic ...
             if (sourceDurationUs > targetDurationUs) {
                 usedSourceDuration = targetDurationUs;
             } else if (sourceDurationUs < targetDurationUs) {
                 const speedValue = sourceDurationUs / targetDurationUs;
                 const speedId = generateUUID();
                 materials.speeds.push({
                     id: speedId,
                     speed: speedValue,
                     mode: 0,
                     type: "speed"
                 });
                 extraMaterialRefs.push(speedId);
                 usedSourceDuration = sourceDurationUs;
             }
         } else {
             // Image fits any duration
             usedSourceDuration = targetDurationUs;
         }

         const localPath = `${process.platform === 'win32' ? '\\' : '/'}resources${process.platform === 'win32' ? '\\' : '/'}${fileName}`;

         materials.videos.push({
           id: materialId,
           type: isVideo ? "video" : "photo",
           path: localPath,
           duration: isVideo ? sourceDurationUs : 10800000000,
           width: 1920,
           height: 1080,
           name: `Scene ${i+1}`
         });

         tracks[0].segments.push({
           id: generateUUID(),
           material_id: materialId,
           extra_material_refs: extraMaterialRefs.length > 0 ? extraMaterialRefs : undefined,
           target_timerange: {
             start: startUs,
             duration: targetDurationUs
           },
           source_timerange: {
             start: 0,
             duration: isVideo ? usedSourceDuration : targetDurationUs
           }
         });

       } catch (e) {
         console.warn(`Export: Failed to visual for segment ${seg.id}`, e);
       }
    }

    // --- Subtitles ---
    if (seg.text) {
       const materialId = generateUUID();
       const contentObj = {
         text: seg.text,
         styles: [
           {
             fill: { content: { solid: { color: [1, 1, 1] } } }, // White
             font_size: 15,
             align: { horizontal: "center", vertical: "center" }
           }
         ]
       };
       
       materials.texts.push({
         id: materialId,
         type: "text",
         content: JSON.stringify(contentObj),
         decoration_id: "",
         font_path: "",
         name: "Subtitle"
       });

       tracks[1].segments.push({
         id: generateUUID(),
         material_id: materialId,
         target_timerange: {
           start: startUs,
           duration: targetDurationUs
         },
         source_timerange: {
           start: 0,
           duration: targetDurationUs
         }
       });
    }
  }

  // --- Construct JSONs ---
  const draftContent = {
    canvas_config: {
      width: 1920,
      height: 1080,
      ratio: "16:9"
    },
    materials: materials,
    tracks: tracks,
    version: 3
  };

  const draftMeta = {
    draft_name: project.title,
    draft_id: generateUUID(),
    draft_root_path: "", // Left empty, Jianying often auto-detects
    tm_draft_create: Date.now() * 1000,
    tm_draft_modified: Date.now() * 1000,
    version: 1
  };

  // Write Config Files to Root of Draft Folder
  const contentHandle = await draftDir.getFileHandle("draft_content.json", { create: true });
  // @ts-ignore
  const contentWritable = await contentHandle.createWritable();
  await contentWritable.write(JSON.stringify(draftContent, null, 2));
  await contentWritable.close();

  const metaHandle = await draftDir.getFileHandle("draft_meta_info.json", { create: true });
  // @ts-ignore
  const metaWritable = await metaHandle.createWritable();
  await metaWritable.write(JSON.stringify(draftMeta, null, 2));
  await metaWritable.close();
};
