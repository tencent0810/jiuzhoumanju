import React, { useState, useRef } from 'react';
import { Button } from './Button';
import { ART_STYLES, ArtStyle, AspectRatio } from '../types';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (title: string, srtContent: string, audioFile: File | null, style: ArtStyle, customStylePrompt: string, aspectRatio: AspectRatio) => void;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [title, setTitle] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<ArtStyle>(ART_STYLES[0]);
  const [customStylePrompt, setCustomStylePrompt] = useState('');
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>("16:9");
  const [srtFile, setSrtFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [isReading, setIsReading] = useState(false);

  const fileInputRefSRT = useRef<HTMLInputElement>(null);
  const fileInputRefAudio = useRef<HTMLInputElement>(null);

  const ratios: AspectRatio[] = ["16:9", "9:16", "1:1", "4:3", "3:4"];

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError("请填写项目名称。");
      return;
    }
    if (!srtFile) {
      setError("请上传 SRT 字幕文件。");
      return;
    }

    setIsReading(true);
    setError('');

    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        if (!content) {
          setError("无法读取字幕文件内容");
          setIsReading(false);
          return;
        }
        onSubmit(title, content, audioFile, selectedStyle, customStylePrompt, selectedRatio);
        setIsReading(false);
      };
      reader.onerror = () => {
        setError("读取字幕文件失败");
        setIsReading(false);
      };
      reader.readAsText(srtFile);
    } catch (e) {
      setError("文件处理出错");
      setIsReading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center border-b border-gray-200 dark:border-gray-800 p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">新建项目 (字幕/配音模式)</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8">
          
          {/* Title */}
          <div>
            <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">项目名称</label>
            <input 
              type="text" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="此处填写剧名"
              className="w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-base"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Style */}
            <div>
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide mb-3">画风设定</label>
              <div className="flex flex-wrap gap-2 mb-3">
                {ART_STYLES.map(style => (
                  <button
                    key={style.key}
                    onClick={() => setSelectedStyle(style)}
                    className={`px-3 py-2 rounded-lg text-sm transition-all border ${
                      selectedStyle.key === style.key 
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md' 
                      : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide mb-3">画面比例 (默认)</label>
              <div className="flex flex-wrap gap-2 mb-3">
                {ratios.map(r => (
                  <button
                    key={r}
                    onClick={() => setSelectedRatio(r)}
                    className={`px-3 py-2 rounded-lg text-sm transition-all border ${
                      selectedRatio === r 
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md' 
                      : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          {selectedStyle.key === 'custom' && (
            <div>
              <input 
                type="text" 
                value={customStylePrompt}
                onChange={(e) => setCustomStylePrompt(e.target.value)}
                placeholder="输入自定义画风提示词..."
                className="w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          )}

          {/* Files */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* SRT Upload */}
            <div className="space-y-3">
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide">字幕文件 (.srt)</label>
              <div 
                onClick={() => fileInputRefSRT.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${srtFile ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/10' : 'border-gray-300 dark:border-gray-700 hover:border-indigo-500 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
              >
                <input 
                  type="file" 
                  ref={fileInputRefSRT} 
                  accept=".srt" 
                  className="hidden" 
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSrtFile(e.target.files[0]);
                    }
                  }} 
                />
                <svg className="w-10 h-10 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="text-sm text-gray-600 dark:text-gray-300 text-center truncate w-full px-2 font-medium">
                  {srtFile ? srtFile.name : "点击上传 SRT"}
                </span>
              </div>
            </div>

            {/* Audio Upload */}
            <div className="space-y-3">
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide">配音文件 (Audio) - 可选</label>
              <div 
                onClick={() => fileInputRefAudio.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${audioFile ? 'border-green-500 bg-green-50 dark:bg-green-900/10' : 'border-gray-300 dark:border-gray-700 hover:border-green-500 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
              >
                <input 
                  type="file" 
                  ref={fileInputRefAudio} 
                  accept="audio/*" 
                  className="hidden" 
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setAudioFile(e.target.files[0]);
                    }
                  }} 
                />
                <svg className="w-10 h-10 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
                <span className="text-sm text-gray-600 dark:text-gray-300 text-center truncate w-full px-2 font-medium">
                  {audioFile ? audioFile.name : "点击上传 MP3/WAV"}
                </span>
              </div>
            </div>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-xl border border-blue-100 dark:border-blue-900/30 text-sm text-blue-700 dark:text-blue-300 space-y-2">
            <p>• 系统将自动解析 SRT 时间轴，并生成对应的分镜卡片。</p>
            <p>• AI 将根据字幕文本提取角色并构思画面。</p>
            <p>• 默认画面比例将应用于此项目中生成的所有场景图。</p>
          </div>

        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 dark:border-gray-800 p-6 bg-gray-50 dark:bg-gray-900/50 rounded-b-2xl flex justify-between items-center">
           <span className="text-red-500 text-sm font-medium">{error}</span>
           <div className="flex space-x-4">
             <Button variant="secondary" onClick={onClose} disabled={isReading}>
               取消
             </Button>
             <Button onClick={handleSubmit} isLoading={isReading}>
               开始解析
             </Button>
           </div>
        </div>
      </div>
    </div>
  );
};