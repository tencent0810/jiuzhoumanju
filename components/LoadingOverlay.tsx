import React from 'react';

interface LoadingOverlayProps {
  isVisible: boolean;
  message: string;
  progress: number; // 0 to 100
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ isVisible, message, progress }) => {
  if (!isVisible) return null;

  return (
    // Container: Covers screen to block clicks (safety) but is largely transparent
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/5 backdrop-blur-[1px] cursor-wait">
      
      {/* Compact Card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-5 w-full max-w-sm animate-fade-in mx-4 relative overflow-hidden">
        
        {/* Decorative Background Glow */}
        <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl"></div>
        <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-24 h-24 bg-purple-500/10 rounded-full blur-2xl"></div>

        <div className="relative flex flex-col items-center text-center">
          
          {/* Header with Spinner */}
          <div className="flex items-center space-x-3 mb-4">
            <div className="relative w-8 h-8">
               <svg className="animate-spin w-full h-full text-indigo-600 dark:text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                 <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                 <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
               </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">AI 正在思考中...</h3>
          </div>

          <p className="text-sm text-gray-600 dark:text-gray-300 mb-5 font-medium px-2">
            {message}
          </p>

          {/* Progress Bar */}
          <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden mb-2">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 transition-all duration-300 ease-out"
              style={{ width: `${Math.max(2, Math.min(100, progress))}%` }}
            ></div>
          </div>
          
          <div className="w-full flex justify-between text-xs text-gray-400 dark:text-gray-500 font-mono">
             <span>Please wait</span>
             <span className="font-bold text-indigo-600 dark:text-indigo-400">{Math.round(progress)}%</span>
          </div>

        </div>
      </div>
    </div>
  );
};