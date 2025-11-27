import React, { useState, useEffect } from 'react';
import { Character, AspectRatio } from '../types';
import { Button } from './Button';

interface CharacterDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character | null;
  onGenerate: (characterId: string, prompt: string, aspectRatio: AspectRatio) => void;
}

export const CharacterDetailModal: React.FC<CharacterDetailModalProps> = ({ 
  isOpen, 
  onClose, 
  character, 
  onGenerate 
}) => {
  const [prompt, setPrompt] = useState('');
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>("1:1");

  // Initialize prompt when character opens
  useEffect(() => {
    if (character) {
      if (character.customPrompt) {
        setPrompt(character.customPrompt);
      } else {
        // Default Prompt Template
        setPrompt(`正面全身图，平视镜头 (front view, looking at camera)，简单纯色背景 (simple background)，人物设定图，高品质插画，杰作，面部细节精致。${character.description}。角色名：${character.name}`);
      }
      // Reset default ratio for new generation session
      setSelectedRatio("1:1");
    }
  }, [character]);

  if (!isOpen || !character) return null;

  const ratios: AspectRatio[] = ["1:1", "16:9", "9:16", "4:3", "3:4"];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl w-full max-w-5xl shadow-2xl flex flex-col md:flex-row overflow-hidden max-h-[90vh]" onClick={e => e.stopPropagation()}>
        
        {/* Left: Image Preview */}
        <div className="md:w-1/2 bg-gray-100 dark:bg-black flex items-center justify-center relative min-h-[350px] md:min-h-0 dark:bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')]">
           {character.avatarUrl ? (
             <img src={character.avatarUrl} alt={character.name} className="w-full h-full object-contain" />
           ) : (
             <div className="text-gray-400 dark:text-gray-600 flex flex-col items-center">
               <span className="text-8xl font-bold opacity-20">{character.name.charAt(0)}</span>
               <p className="mt-4 text-base text-gray-500">暂无头像预览</p>
             </div>
           )}
           {character.isGenerating && (
             <div className="absolute inset-0 bg-white/70 dark:bg-black/70 flex flex-col items-center justify-center z-10 backdrop-blur-sm">
                <svg className="animate-spin h-12 w-12 text-indigo-500 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="text-indigo-600 dark:text-indigo-400 font-medium animate-pulse tracking-wide">AI 正在绘制...</span>
             </div>
           )}
        </div>

        {/* Right: Controls */}
        <div className="md:w-1/2 p-8 md:p-10 flex flex-col bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800">
           <div className="flex justify-between items-start mb-8">
             <div>
               <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-3">{character.name}</h2>
               <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 max-h-32 overflow-y-auto border border-gray-200 dark:border-gray-800">
                 <p className="text-gray-700 dark:text-gray-300 text-base leading-relaxed">{character.description}</p>
               </div>
             </div>
             <button onClick={onClose} className="text-gray-400 hover:text-gray-900 dark:hover:text-white p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
               </svg>
             </button>
           </div>

           <div className="flex-1 space-y-6 flex flex-col">
             
             {/* Ratio Selector */}
             <div>
               <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3 block">尺寸比例</label>
               <div className="flex space-x-3">
                 {ratios.map(r => (
                   <button
                     key={r}
                     onClick={() => setSelectedRatio(r)}
                     className={`px-4 py-2 text-sm rounded-lg border transition-colors ${
                       selectedRatio === r 
                       ? 'bg-indigo-600 border-indigo-500 text-white shadow-md' 
                       : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                     }`}
                   >
                     {r}
                   </button>
                 ))}
               </div>
             </div>

             <div className="flex-1 flex flex-col">
               <label className="text-sm font-bold text-indigo-600 dark:text-indigo-400 mb-3 flex justify-between items-center">
                 <span>生成提示词 (Prompt)</span>
                 <span className="text-xs font-normal text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">可自由编辑</span>
               </label>
               <textarea 
                 value={prompt}
                 onChange={(e) => setPrompt(e.target.value)}
                 className="flex-1 w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl p-4 text-base text-gray-900 dark:text-gray-300 focus:ring-2 focus:ring-indigo-500/50 outline-none resize-none leading-relaxed shadow-inner"
                 placeholder="输入角色生成的提示词..."
               />
               <p className="text-xs text-gray-500 mt-2">
                 * 建议保持“简单背景”、“正面平视”等关键词，以确保后续溶图效果最佳。
               </p>
             </div>
           </div>

           <div className="mt-10 flex space-x-4 border-t border-gray-200 dark:border-gray-800 pt-8">
             <Button variant="secondary" onClick={onClose} className="flex-1">
               关闭
             </Button>
             <Button 
               onClick={() => onGenerate(character.id, prompt, selectedRatio)} 
               isLoading={character.isGenerating}
               className="flex-[2] py-3 text-lg"
             >
               {character.avatarUrl ? '重新生成' : '生成头像'}
             </Button>
           </div>
        </div>
      </div>
    </div>
  );
};