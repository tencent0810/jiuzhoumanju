import React from 'react';
import { Project } from '../types';

interface ProjectCardProps {
  project: Project;
  onClick: (project: Project) => void;
  onDelete: (projectId: string) => void;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project, onClick, onDelete }) => {
  const characterCount = Object.keys(project.characters).length;
  const segmentCount = project.segments.length;
  const lastModifiedDate = new Date(project.updatedAt).toLocaleDateString();

  const coverImage = project.segments.find(s => s.sceneImageUrl)?.sceneImageUrl;

  return (
    <div 
      className="group relative h-96 w-full rounded-2xl overflow-hidden cursor-pointer transition-all duration-500 hover:shadow-[0_0_30px_rgba(79,70,229,0.15)] border border-gray-200 dark:border-white/5 hover:border-indigo-500/30 bg-white dark:bg-[#0a0a0c]"
      onClick={() => onClick(project)}
    >
      {/* Background Image or Gradient */}
      <div className="absolute inset-0 bg-gray-100 dark:bg-gray-900 transition-transform duration-700 group-hover:scale-105">
        {coverImage ? (
          <img 
            src={coverImage} 
            alt="Cover" 
            className="w-full h-full object-cover opacity-90 dark:opacity-60 group-hover:opacity-100 transition-all duration-500"
          />
        ) : (
          <div className="w-full h-full dark:bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-800 via-gray-950 to-black bg-gradient-to-br from-gray-100 to-gray-200 p-6 flex items-center justify-center opacity-40">
             <span className="text-gray-900 dark:text-white font-serif text-6xl opacity-10 select-none tracking-tighter">九州</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/80 to-transparent dark:from-[#0a0a0c] dark:via-[#0a0a0c]/80 dark:to-transparent" />
      </div>

      {/* Content Container */}
      <div className="absolute inset-0 flex flex-col justify-end p-8 z-10">
        
        {/* Title Area */}
        <div className="transform transition-transform duration-300 group-hover:-translate-y-2">
           <h3 className="text-3xl font-bold text-gray-900 dark:text-white mb-3 leading-tight drop-shadow-sm line-clamp-2">
            {project.title}
          </h3>
          
          <div className="flex items-center space-x-3 text-sm text-gray-600 dark:text-gray-400 mb-4">
             <span className="bg-white/80 dark:bg-white/10 backdrop-blur-md px-2.5 py-1 rounded text-gray-800 dark:text-gray-200 font-mono border border-gray-200 dark:border-white/5 font-medium">
               {segmentCount} SHOTS
             </span>
             <span className="flex items-center px-2 py-0.5 rounded text-gray-600 dark:text-gray-300">
               <svg className="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0z" />
               </svg>
               {characterCount}
             </span>
             <span className="opacity-60 text-xs ml-auto">{lastModifiedDate}</span>
          </div>
        </div>

        {/* Hidden Description */}
        <div className="h-0 overflow-hidden group-hover:h-auto transition-all duration-300 opacity-0 group-hover:opacity-100">
           <p className="text-gray-600 dark:text-gray-400 text-base line-clamp-3 font-serif leading-relaxed mb-4 border-t border-gray-300 dark:border-white/10 pt-4">
            {project.excerpt || "暂无描述..."}
          </p>
        </div>
      </div>

      {/* Delete Button */}
      <button 
        onClick={(e) => {
          e.stopPropagation();
          onDelete(project.id);
        }}
        className="absolute top-5 right-5 text-gray-500 dark:text-gray-400 hover:text-white bg-white/60 dark:bg-black/40 hover:bg-red-500 dark:hover:bg-red-600/80 p-2.5 rounded-full backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all border border-gray-200 dark:border-white/5 hover:border-transparent transform translate-y-[-10px] group-hover:translate-y-0 shadow-sm"
        title="删除项目"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  );
};