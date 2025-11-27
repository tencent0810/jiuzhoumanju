
import React, { useState, useEffect } from 'react';
import { Button } from './Button';
import { fileFileSystem } from '../services/fileSystemService';

interface GeneralSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GeneralSettingsModal: React.FC<GeneralSettingsModalProps> = ({ isOpen, onClose }) => {
  const [jianyingPath, setJianyingPath] = useState('');
  const [workspacePath, setWorkspacePath] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved'>('idle');

  useEffect(() => {
    if (isOpen) {
      const storedJianying = localStorage.getItem('novelviz_jianying_path') || '';
      const storedWorkspace = localStorage.getItem('novelviz_workspace_path') || '';
      setJianyingPath(storedJianying);
      setWorkspacePath(storedWorkspace);
      setSaveStatus('idle');
    }
  }, [isOpen]);

  const handleSelectWorkspace = async () => {
    const dirName = await fileFileSystem.selectWorkspace();
    if (dirName) {
      const displayPath = `[已授权] ${dirName}`;
      setWorkspacePath(displayPath);
      localStorage.setItem('novelviz_workspace_path', displayPath);
    }
  };

  const handleSelectJianying = async () => {
    const dirName = await fileFileSystem.selectJianyingWorkspace();
    if (dirName) {
      const displayPath = `[已授权] ${dirName}`;
      setJianyingPath(displayPath);
      localStorage.setItem('novelviz_jianying_path', displayPath);
    }
  };

  const handleSave = () => {
    // Paths are saved immediately on selection to localStorage for UI persistence, 
    // but the actual handles are in memory.
    setSaveStatus('saved');
    setTimeout(() => {
      onClose();
    }, 500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl w-full max-w-md shadow-2xl p-8 space-y-8 animate-fade-in">
        <div className="flex justify-between items-center border-b border-gray-200 dark:border-gray-800 pb-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center">
            <svg className="w-6 h-6 mr-3 text-indigo-600 dark:text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            全局设置
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-6">
          <div className="space-y-3">
            <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">本地工作目录 (Workspace)</label>
             <div className="flex gap-2">
                <input 
                  type="text" 
                  value={workspacePath}
                  onChange={(e) => {
                    setWorkspacePath(e.target.value);
                    localStorage.setItem('novelviz_workspace_path', e.target.value);
                  }}
                  placeholder="可粘贴路径，但必须点击右侧按钮授权"
                  className="flex-1 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-700 text-sm font-mono"
                />
                <Button onClick={handleSelectWorkspace} className="shrink-0 px-4">
                   授权/选择
                </Button>
            </div>
            <p className="text-xs text-orange-500 font-medium">
              * 用于存放生成的素材。浏览器安全限制：即使粘贴路径，首次使用也<b>必须点击按钮授权</b>。
            </p>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">剪映草稿目录 (Jianying Drafts)</label>
            <div className="flex gap-2">
                <input 
                  type="text" 
                  value={jianyingPath}
                  onChange={(e) => {
                    setJianyingPath(e.target.value);
                    localStorage.setItem('novelviz_jianying_path', e.target.value);
                  }}
                  placeholder="例如: .../JianyingPro/User/Drafts"
                  className="flex-1 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-700 text-sm font-mono"
                />
                <Button onClick={handleSelectJianying} className="shrink-0 px-4">
                   授权/选择
                </Button>
            </div>
            <p className="text-xs text-gray-500">
               请选择或粘贴剪映 <b>Drafts</b> 文件夹路径。导出时需要该目录的写入权限。
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-4 pt-6 border-t border-gray-200 dark:border-gray-800">
           <Button variant="secondary" onClick={onClose} className="w-1/2">
             取消
           </Button>
           <Button variant="primary" onClick={handleSave} className="w-1/2">
             {saveStatus === 'saved' ? '已保存' : '完成'}
           </Button>
        </div>
      </div>
    </div>
  );
};
