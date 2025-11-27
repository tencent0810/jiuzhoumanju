import React, { useState, useEffect, useRef } from 'react';
import { Segment, Character } from '../types';
import { Button } from './Button';

interface SegmentCardProps {
  segment: Segment;
  projectCharacters: Record<string, Character>;
  isFirst: boolean;
  isLast: boolean;
  onGenerateScene: (segmentId: string, includeCharacters: boolean) => void;
  onGenerateVideo: (segmentId: string) => void; // New prop
  onGenerateAvatar: (characterId: string) => void;
  onUpdateText: (segmentId: string, text: string) => void;
  onUpdateSummary: (segmentId: string, summary: string) => void;
  onUpdateVideoPrompt: (segmentId: string, prompt: string) => void;
  onMergeUp: (segmentId: string) => void;
  onMergeDown: (segmentId: string) => void;
  onAddCharacter: (segmentId: string, characterId: string) => void;
  onRemoveCharacter: (segmentId: string, characterId: string) => void;
  onPreviewImage: (url: string) => void;
}

export const SegmentCard: React.FC<SegmentCardProps> = ({ 
  segment, 
  projectCharacters,
  isFirst,
  isLast,
  onGenerateScene, 
  onGenerateVideo,
  onGenerateAvatar,
  onUpdateText,
  onUpdateSummary,
  onUpdateVideoPrompt,
  onMergeUp,
  onMergeDown,
  onAddCharacter,
  onRemoveCharacter,
  onPreviewImage
}) => {
  const [includeCharacters, setIncludeCharacters] = useState(true);
  const [localText, setLocalText] = useState(segment.text);
  const [localSummary, setLocalSummary] = useState(segment.summary);
  const [localVideoPrompt, setLocalVideoPrompt] = useState(segment.videoPrompt || "");
  const [isAddCharOpen, setIsAddCharOpen] = useState(false);
  const addCharRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    setLocalText(segment.text);
  }, [segment.text]);

  useEffect(() => {
    setLocalSummary(segment.summary);
  }, [segment.summary]);

  useEffect(() => {
    setLocalVideoPrompt(segment.videoPrompt || "");
  }, [segment.videoPrompt]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (addCharRef.current && !addCharRef.current.contains(event.target as Node)) {
        setIsAddCharOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const segmentCharacters = segment.characterIds
    .map(id => projectCharacters[id])
    .filter(Boolean);

  const availableAvatars = segmentCharacters.filter(c => c.avatarUrl).length;

  const availableToAdd: Character[] = (Object.values(projectCharacters) as Character[]).filter(
    c => !segment.characterIds.includes(c.id)
  );

  const formatTime = (seconds?: number) => {
    if (seconds === undefined) return "--:--";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getDuration = () => {
    if (segment.startTime !== undefined && segment.endTime !== undefined) {
      const dur = segment.endTime - segment.startTime;
      return dur.toFixed(1) + "s";
    }
    return "";
  };

  const canMergeDown = !isLast || (isLast && segment.subSegments && segment.subSegments.length > 1);

  return (
    <div className="group relative bg-white dark:bg-[#0f111a]/80 backdrop-blur-md border border-gray-200 dark:border-white/5 rounded-xl transition-all duration-300 shadow-sm hover:shadow-lg hover:shadow-indigo-900/10 flex flex-row min-h-[260px]">
      
      {/* Index Badge */}
      <div className="absolute top-0 left-0 bg-gray-100 dark:bg-gray-900/90 px-3 py-1 rounded-br-lg rounded-tl-xl text-xs font-mono text-gray-600 dark:text-gray-500 z-20 border-r border-b border-gray-200 dark:border-white/5 select-none flex items-center shadow-sm">
         <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-2">#{segment.order + 1}</span>
         {segment.startTime !== undefined && (
           <span className="flex items-center gap-2">
             <span>{formatTime(segment.startTime)} - {formatTime(segment.endTime)}</span>
             <span className="bg-gray-200 dark:bg-gray-800 px-1.5 py-0.5 rounded text-[10px] font-bold text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-700">
               {getDuration()}
             </span>
           </span>
         )}
      </div>

      {/* COLUMN 1: Script & Controls (30%) */}
      <div className="w-[30%] flex flex-col border-r border-gray-200 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.01] relative z-10 rounded-l-xl rounded-tr-none">
        
        {/* Script Area */}
        <div className="flex-1 p-5 pt-10">
          <textarea
            value={localText}
            onChange={(e) => {
              setLocalText(e.target.value);
              onUpdateText(segment.id, e.target.value);
            }}
            className="w-full h-full bg-transparent border-0 p-0 text-gray-800 dark:text-gray-200 font-serif text-lg leading-loose focus:ring-0 resize-none placeholder-gray-400 dark:placeholder-gray-700/50"
            placeholder="输入分镜描述..."
            spellCheck={false}
          />
        </div>

        {/* Character Management Area */}
        <div className="border-t border-gray-200 dark:border-white/5 bg-gray-100/50 dark:bg-gray-900/40 p-3 flex items-center justify-between min-h-[64px] rounded-bl-xl">
           <div className="flex items-center flex-wrap gap-3 flex-1 mr-2">
              {/* Add Button */}
              <div className="relative" ref={addCharRef}>
                <button 
                  onClick={() => setIsAddCharOpen(!isAddCharOpen)}
                  className="w-10 h-10 rounded-full border border-dashed border-gray-300 dark:border-gray-600 hover:border-indigo-500 hover:text-indigo-500 text-gray-400 flex items-center justify-center transition-colors bg-white dark:bg-transparent"
                  title="添加角色"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                </button>
                {/* Dropdown */}
                {isAddCharOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-72 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl overflow-hidden z-50 animate-fade-in">
                     <div className="max-h-72 overflow-y-auto">
                        {availableToAdd.length > 0 ? (
                          availableToAdd.map(char => (
                            <div 
                              key={char.id}
                              className="px-4 py-3 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 cursor-pointer flex items-center space-x-3 transition-colors"
                              onClick={() => {
                                onAddCharacter(segment.id, char.id);
                                setIsAddCharOpen(false);
                              }}
                            >
                               <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden flex-shrink-0 border border-gray-200 dark:border-gray-700">
                                  {char.avatarUrl ? <img src={char.avatarUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">{char.name[0]}</div>}
                               </div>
                               <span className="text-base font-medium text-gray-800 dark:text-gray-200 truncate">{char.name}</span>
                            </div>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-sm text-gray-500 italic">无其他角色</div>
                        )}
                     </div>
                  </div>
                )}
              </div>

              {/* Character List */}
              {segmentCharacters.map(char => (
                <div 
                  key={char.id} 
                  className="relative group/avatar"
                >
                  <div 
                    onClick={() => onGenerateAvatar(char.id)}
                    className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 cursor-pointer hover:border-indigo-500 overflow-hidden transition-transform hover:scale-105 shadow-sm"
                    title={char.name}
                  >
                    {char.avatarUrl ? (
                      <img src={char.avatarUrl} alt={char.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-500 font-bold bg-gray-100 dark:bg-gray-800">
                        {char.name[0]}
                      </div>
                    )}
                  </div>
                  {/* Remove Button (Hover) */}
                  <button
                    onClick={(e) => { e.stopPropagation(); onRemoveCharacter(segment.id, char.id); }}
                    className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity shadow-sm hover:bg-red-600 border border-white/20"
                    title="移除"
                  >
                    <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ))}
           </div>

           {/* Merge Controls (Compact) */}
           <div className="flex space-x-1 pl-2 border-l border-gray-200 dark:border-white/10 shrink-0">
             <button 
               onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!isFirst) onMergeUp(segment.id); }}
               disabled={isFirst}
               className={`p-1.5 rounded hover:bg-gray-200 dark:hover:bg-white/10 transition-colors ${isFirst ? 'text-gray-300 dark:text-gray-800 cursor-not-allowed' : 'text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400'}`}
               title="向上合并"
             >
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
             </button>
             <button 
               onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (canMergeDown) onMergeDown(segment.id); }}
               disabled={!canMergeDown}
               className={`p-1.5 rounded hover:bg-gray-200 dark:hover:bg-white/10 transition-colors ${!canMergeDown ? 'text-gray-300 dark:text-gray-800 cursor-not-allowed' : 'text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400'}`}
               title="向下拆分"
             >
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
             </button>
           </div>
        </div>
      </div>

      {/* COLUMN 2: Visual Preview & Prompt (35%) */}
      <div className="w-[35%] flex flex-row border-r border-gray-200 dark:border-white/5 relative bg-gray-50 dark:bg-black/20">
         {/* Left: Image Prompt */}
         <div className="w-1/2 flex flex-col border-r border-gray-200 dark:border-white/5 p-3 bg-gray-100/50 dark:bg-gray-900/30">
            <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mb-2 flex justify-between items-center">
               <span>绘画提示词</span>
               {availableAvatars > 0 && (
                  <label className="flex items-center space-x-1 cursor-pointer" title="在画面中融入角色形象">
                    <input 
                      type="checkbox" 
                      checked={includeCharacters}
                      onChange={(e) => setIncludeCharacters(e.target.checked)}
                      className="w-3.5 h-3.5 rounded bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-indigo-500 focus:ring-0"
                    />
                    <span className="text-[10px] text-gray-600 dark:text-gray-500">角色</span>
                  </label>
               )}
            </div>
            <textarea
              value={localSummary}
              onChange={(e) => {
                 setLocalSummary(e.target.value);
                 onUpdateSummary(segment.id, e.target.value);
              }}
              className="flex-1 w-full bg-white dark:bg-black/20 border border-gray-200 dark:border-white/5 rounded p-2 text-sm text-gray-700 dark:text-gray-300 focus:ring-1 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-none resize-none placeholder-gray-400 dark:placeholder-gray-700 leading-snug"
              placeholder="AI 自动生成的绘画提示词..."
            />
            <div className="mt-3">
               <Button 
                  onClick={() => onGenerateScene(segment.id, includeCharacters)}
                  isLoading={segment.isGeneratingScene}
                  className="w-full text-sm py-1.5 h-9 bg-indigo-50 dark:bg-indigo-600/20 hover:bg-indigo-100 dark:hover:bg-indigo-600 border border-indigo-200 dark:border-indigo-500/30 hover:border-transparent transition-all text-indigo-700 dark:text-indigo-200 dark:hover:text-white"
               >
                  {segment.sceneImageUrl ? "重新生成" : "生成插图"}
               </Button>
            </div>
         </div>

         {/* Right: Image Preview */}
         <div className="w-1/2 relative bg-gray-200/50 dark:bg-black/40 flex items-center justify-center group/scene">
            {segment.isGeneratingScene && (
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gray-200 dark:bg-gray-800 z-30">
                <div className="h-full bg-indigo-500 animate-progress-indeterminate shadow-[0_0_10px_#6366f1]"></div>
              </div>
            )}
            
            {segment.sceneImageUrl ? (
               <div 
                 className="relative w-full h-full flex items-center justify-center p-3 cursor-zoom-in group/image"
                 onClick={() => onPreviewImage(segment.sceneImageUrl!)}
               >
                 <img 
                   src={segment.sceneImageUrl} 
                   alt="Scene" 
                   className="max-h-full w-full object-contain rounded-md shadow-sm" 
                 />
                 <div className="absolute inset-0 bg-black/0 group-hover/image:bg-black/10 transition-colors flex items-center justify-center">
                    <svg className="w-8 h-8 text-white opacity-0 group-hover/image:opacity-100 transition-opacity drop-shadow-lg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                    </svg>
                 </div>
               </div>
            ) : (
               <div className="text-center opacity-30 px-3">
                  <svg className="w-8 h-8 mx-auto text-gray-400 dark:text-gray-500 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  <span className="text-[10px] text-gray-500 block font-medium">无预览图</span>
               </div>
            )}
         </div>
      </div>

      {/* COLUMN 3: Video Preview & Prompt (35%) */}
      <div className="w-[35%] flex flex-row relative bg-gray-100/50 dark:bg-black/60 rounded-r-xl">
         {/* Left: Video Prompt */}
         <div className="w-1/2 flex flex-col border-r border-gray-200 dark:border-white/5 p-3 bg-gray-100 dark:bg-gray-900/30">
            <div className="text-xs font-bold text-purple-600 dark:text-purple-400 mb-2">视频提示词</div>
            <textarea
              value={localVideoPrompt}
              onChange={(e) => {
                 setLocalVideoPrompt(e.target.value);
                 onUpdateVideoPrompt(segment.id, e.target.value);
              }}
              className="flex-1 w-full bg-white dark:bg-black/20 border border-gray-200 dark:border-white/5 rounded p-2 text-sm text-gray-700 dark:text-gray-300 focus:ring-1 focus:ring-purple-500/50 focus:border-purple-500/50 outline-none resize-none placeholder-gray-400 dark:placeholder-gray-700 leading-snug"
              placeholder="用于生成视频的提示词..."
            />
            <div className="mt-3">
               <Button 
                  onClick={() => onGenerateVideo(segment.id)}
                  isLoading={segment.isGeneratingVideo}
                  className="w-full text-sm py-1.5 h-9 bg-purple-50 dark:bg-purple-600/10 hover:bg-purple-100 dark:hover:bg-purple-600/20 border border-purple-200 dark:border-purple-500/20 hover:border-transparent transition-all text-purple-600 dark:text-purple-400 dark:hover:text-purple-300"
               >
                  {segment.sceneVideoUrl ? "重新生成视频" : "生成视频"}
               </Button>
            </div>
         </div>

         {/* Right: Video Preview */}
         <div className="w-1/2 relative flex items-center justify-center group/video bg-gray-200/50 dark:bg-transparent rounded-br-xl">
             {segment.isGeneratingVideo && (
                <div className="absolute inset-0 bg-black/10 dark:bg-black/50 z-20 flex flex-col items-center justify-center backdrop-blur-sm rounded-br-xl">
                    <svg className="animate-spin h-8 w-8 text-purple-500 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                       <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                       <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-[10px] text-purple-600 dark:text-purple-300 font-bold animate-pulse">视频生成中...</span>
                </div>
             )}

             {segment.sceneVideoUrl ? (
                <video src={segment.sceneVideoUrl} className="w-full h-full object-cover rounded-br-xl" controls />
             ) : (
                <div className="text-center opacity-30">
                   <svg className="w-8 h-8 text-gray-400 dark:text-gray-500 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                   </svg>
                   <span className="text-[10px] text-gray-500 tracking-wider font-medium">VIDEO</span>
                </div>
             )}
         </div>
      </div>
    </div>
  );
};