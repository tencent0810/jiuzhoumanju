import React, { useState, useEffect } from 'react';
import { Button } from './Button';
import { ModelProvider } from '../types';
import { testConnection } from '../services/geminiService';

interface ModelManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
}

const generateId = () => Math.random().toString(36).substr(2, 9);

export const ModelManagementModal: React.FC<ModelManagementModalProps> = ({ isOpen, onClose, onSave }) => {
  const [providers, setProviders] = useState<ModelProvider[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  // Editing state
  const [editName, setEditName] = useState('');
  const [editBaseUrl, setEditBaseUrl] = useState('');
  const [editApiKey, setEditApiKey] = useState('');
  
  // UI state
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState('');

  // Load from LS
  useEffect(() => {
    if (isOpen) {
      const stored = localStorage.getItem('novelviz_model_providers');
      let loadedProviders: ModelProvider[] = [];
      
      if (stored) {
        loadedProviders = JSON.parse(stored);
      } else {
        const legacyKey = localStorage.getItem('novelviz_apiKey');
        const legacyUrl = localStorage.getItem('novelviz_baseUrl');
        if (legacyKey) {
          loadedProviders = [{
            id: 'legacy_default',
            name: 'DMX API (Legacy)',
            apiKey: legacyKey,
            baseUrl: legacyUrl || 'https://www.dmxapi.cn',
            isActive: true
          }];
          localStorage.setItem('novelviz_model_providers', JSON.stringify(loadedProviders));
        }
      }

      setProviders(loadedProviders);
      if (loadedProviders.length > 0) {
        const active = loadedProviders.find(p => p.isActive);
        selectProvider(active ? active.id : loadedProviders[0].id, loadedProviders);
      } else {
        createNewProvider();
      }
    }
  }, [isOpen]);

  const selectProvider = (id: string, currentList = providers) => {
    const target = currentList.find(p => p.id === id);
    if (target) {
      setSelectedId(id);
      setEditName(target.name);
      setEditBaseUrl(target.baseUrl);
      setEditApiKey(target.apiKey);
      setTestStatus('idle');
      setTestMessage('');
    }
  };

  const createNewProvider = () => {
    const newId = generateId();
    const newProvider: ModelProvider = {
      id: newId,
      name: 'DMX 服务',
      baseUrl: 'https://www.dmxapi.cn',
      apiKey: '',
      isActive: providers.length === 0 
    };
    
    const newList = [...providers, newProvider];
    setProviders(newList);
    selectProvider(newId, newList);
  };

  const handleDelete = (id: string) => {
    if (!confirm('确定删除此模型配置吗？')) return;
    const newList = providers.filter(p => p.id !== id);
    setProviders(newList);
    localStorage.setItem('novelviz_model_providers', JSON.stringify(newList));
    
    if (selectedId === id) {
      if (newList.length > 0) selectProvider(newList[0].id, newList);
      else createNewProvider();
    }
  };

  const handleSaveCurrent = () => {
    if (!selectedId) return;
    
    const newList = providers.map(p => {
      if (p.id === selectedId) {
        return {
          ...p,
          name: editName,
          baseUrl: editBaseUrl,
          apiKey: editApiKey
        };
      }
      return p;
    });

    setProviders(newList);
    localStorage.setItem('novelviz_model_providers', JSON.stringify(newList));
    
    const active = newList.find(p => p.isActive);
    if (active) {
      localStorage.setItem('novelviz_apiKey', active.apiKey);
      localStorage.setItem('novelviz_baseUrl', active.baseUrl);
    }
    
    const btn = document.getElementById('save-btn');
    if (btn) {
      const originalText = btn.innerText;
      btn.innerText = '已保存';
      setTimeout(() => btn.innerText = originalText, 1000);
    }
    
    if (onSave) onSave();
  };

  const handleSetActive = (id: string) => {
    const newList = providers.map(p => ({
      ...p,
      isActive: p.id === id
    }));
    setProviders(newList);
    localStorage.setItem('novelviz_model_providers', JSON.stringify(newList));
    
    const active = newList.find(p => p.isActive);
    if (active) {
      localStorage.setItem('novelviz_apiKey', active.apiKey);
      localStorage.setItem('novelviz_baseUrl', active.baseUrl);
    }

    if (onSave) onSave();
  };

  const handleTestConnection = async () => {
    if (!editApiKey) {
      setTestStatus('error');
      setTestMessage('请输入 API Key');
      return;
    }

    setTestStatus('testing');
    setTestMessage('正在连接...');

    try {
      await testConnection(editApiKey, editBaseUrl);
      setTestStatus('success');
      setTestMessage('连接成功！');
    } catch (error: any) {
      setTestStatus('error');
      setTestMessage(`连接失败: ${error.message || '未知错误'}`);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#0f111a] border border-gray-200 dark:border-gray-800 rounded-2xl w-full max-w-4xl shadow-2xl flex overflow-hidden h-[650px]">
        
        {/* Left Sidebar: List */}
        <div className="w-1/3 border-r border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-black/20 flex flex-col">
          <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
            <h3 className="font-bold text-gray-800 dark:text-gray-200">接入列表</h3>
            <button 
              onClick={createNewProvider}
              className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded transition-colors font-medium shadow-sm"
            >
              + 新建
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {providers.map(p => (
              <div 
                key={p.id}
                onClick={() => selectProvider(p.id)}
                className={`group p-4 rounded-xl cursor-pointer border transition-all ${
                  selectedId === p.id 
                    ? 'bg-white dark:bg-gray-800 border-indigo-500/50 shadow-md ring-1 ring-black/5 dark:ring-white/5' 
                    : 'bg-transparent border-transparent hover:bg-gray-200 dark:hover:bg-gray-800/50'
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className={`font-medium text-base truncate ${selectedId === p.id ? 'text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400'}`}>
                    {p.name || '未命名配置'}
                  </span>
                  {p.isActive && (
                    <span className="text-[10px] bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full border border-green-200 dark:border-green-800 font-medium">
                      使用中
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-600 truncate font-mono mt-1">
                  {p.baseUrl}
                </div>
              </div>
            ))}
            {providers.length === 0 && (
              <div className="text-center py-12 text-gray-500 text-sm">
                暂无配置，请点击新建
              </div>
            )}
          </div>
        </div>

        {/* Right Main: Edit Form */}
        <div className="w-2/3 flex flex-col bg-white dark:bg-gray-900/50">
          <div className="p-6 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
             <h3 className="text-xl font-bold text-gray-900 dark:text-white">DMX 配置详情</h3>
             <button onClick={onClose} className="text-gray-400 hover:text-gray-900 dark:hover:text-white p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                 <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
               </svg>
             </button>
          </div>

          <div className="flex-1 p-8 space-y-8 overflow-y-auto">
             {selectedId ? (
               <>
                 <div className="space-y-3">
                   <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">配置名称</label>
                   <input 
                     type="text" 
                     value={editName}
                     onChange={(e) => setEditName(e.target.value)}
                     className="w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                     placeholder="例如：DMX API"
                   />
                 </div>

                 <div className="space-y-3">
                   <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">接口地址 (Base URL)</label>
                   <input 
                     type="text" 
                     value={editBaseUrl}
                     onChange={(e) => setEditBaseUrl(e.target.value)}
                     className="w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                     placeholder="https://www.dmxapi.cn"
                   />
                   <p className="text-xs text-gray-500">默认推荐：https://www.dmxapi.cn</p>
                 </div>

                 <div className="space-y-3">
                   <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">API Key</label>
                   <input 
                     type="password" 
                     value={editApiKey}
                     onChange={(e) => setEditApiKey(e.target.value)}
                     className="w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                     placeholder="sk-..."
                   />
                 </div>

                 {/* Test Result */}
                 {testStatus !== 'idle' && (
                    <div className={`text-sm px-4 py-3 rounded-lg border flex items-center ${
                      testStatus === 'success' 
                        ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400' 
                        : testStatus === 'error' 
                          ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'
                          : 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400'
                    }`}>
                      <div className="flex items-center">
                         {testStatus === 'testing' && <span className="animate-spin mr-3 font-bold">⟳</span>}
                         {testMessage}
                      </div>
                    </div>
                 )}

                 <div className="pt-6 flex items-center justify-between border-t border-gray-200 dark:border-gray-800 mt-auto">
                    <div className="flex space-x-4">
                       <Button variant="ghost" onClick={handleTestConnection} disabled={testStatus === 'testing'}>
                         测试连接
                       </Button>
                       <Button id="save-btn" onClick={handleSaveCurrent}>
                         保存修改
                       </Button>
                    </div>
                    
                    <div className="flex space-x-4 items-center">
                       {providers.find(p => p.id === selectedId && !p.isActive) && (
                         <Button variant="secondary" onClick={() => handleSetActive(selectedId)}>
                           设为使用中
                         </Button>
                       )}
                       <button 
                         onClick={() => handleDelete(selectedId)}
                         className="px-3 py-2 text-sm text-red-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
                       >
                         删除
                       </button>
                    </div>
                 </div>
               </>
             ) : (
               <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-600">
                 请选择左侧配置或新建
               </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};