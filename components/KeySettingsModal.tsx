import React, { useState, useEffect } from 'react';
import { Button } from './Button';
import { testConnection } from '../services/geminiService';

interface KeySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

export const KeySettingsModal: React.FC<KeySettingsModalProps> = ({ isOpen, onClose, onSave }) => {
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://www.dmxapi.cn');
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      const storedKey = localStorage.getItem('novelviz_apiKey') || '';
      const storedUrl = localStorage.getItem('novelviz_baseUrl') || 'https://www.dmxapi.cn';
      setApiKey(storedKey);
      setBaseUrl(storedUrl);
      setTestStatus('idle');
      setTestMessage('');
    }
  }, [isOpen]);

  const handleTest = async () => {
    if (!apiKey) {
      setTestStatus('error');
      setTestMessage('请输入 API Key');
      return;
    }

    setTestStatus('testing');
    setTestMessage('正在连接...');

    try {
      await testConnection(apiKey, baseUrl);
      setTestStatus('success');
      setTestMessage('连接成功！API Key 有效。');
    } catch (error: any) {
      setTestStatus('error');
      setTestMessage(`连接失败: ${error.message || '未知错误'}`);
    }
  };

  const handleSave = () => {
    if (apiKey.trim()) {
      localStorage.setItem('novelviz_apiKey', apiKey.trim());
    } else {
      localStorage.removeItem('novelviz_apiKey');
    }
    
    if (baseUrl.trim()) {
      localStorage.setItem('novelviz_baseUrl', baseUrl.trim());
    } else {
      localStorage.removeItem('novelviz_baseUrl');
    }
    
    onSave();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-6">
        <div className="flex justify-between items-center border-b border-gray-800 pb-4">
          <h3 className="text-xl font-bold text-white">配置 API 密钥</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400">API Key (DMXAPI)</label>
            <input 
              type="password" 
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setTestStatus('idle');
              }}
              placeholder="sk-..."
              className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder-gray-600"
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400">接口地址 (Base URL)</label>
            <input 
              type="text" 
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setTestStatus('idle');
              }}
              placeholder="https://www.dmxapi.cn"
              className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder-gray-600"
            />
            <p className="text-xs text-gray-500">
              默认为 DMXAPI 地址: <span className="text-indigo-400 font-mono">https://www.dmxapi.cn</span>
            </p>
          </div>
          
          {/* 测试结果反馈 */}
          {testStatus !== 'idle' && (
            <div className={`text-xs px-3 py-2 rounded border ${
              testStatus === 'success' 
                ? 'bg-green-900/20 border-green-800 text-green-400' 
                : testStatus === 'error' 
                  ? 'bg-red-900/20 border-red-800 text-red-400'
                  : 'bg-indigo-900/20 border-indigo-800 text-indigo-400'
            }`}>
               <div className="flex items-center">
                 {testStatus === 'testing' && (
                   <svg className="animate-spin -ml-1 mr-2 h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                     <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                     <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                   </svg>
                 )}
                 {testStatus === 'success' && (
                   <svg className="w-3 h-3 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                     <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                   </svg>
                 )}
                 {testStatus === 'error' && (
                   <svg className="w-3 h-3 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                     <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                   </svg>
                 )}
                 {testMessage}
               </div>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-3 pt-2">
          <Button 
            variant="ghost" 
            onClick={handleTest} 
            disabled={testStatus === 'testing' || !apiKey}
            className="w-1/3 bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 hover:text-white"
          >
            测试连接
          </Button>
          <div className="flex-1 flex space-x-3">
             <Button variant="secondary" onClick={onClose} className="w-1/2">
               取消
             </Button>
             <Button variant="primary" onClick={handleSave} className="w-1/2">
               保存
             </Button>
          </div>
        </div>
      </div>
    </div>
  );
};