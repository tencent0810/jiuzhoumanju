import React from 'react';
import { Character } from '../types';

interface CharacterChipProps {
  character: Character;
  onClick: (character: Character) => void;
}

export const CharacterChip: React.FC<CharacterChipProps> = ({ character, onClick }) => {
  return (
    <div 
      className="group relative flex items-center space-x-4 bg-white dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-2xl p-4 pr-6 transition-all hover:bg-gray-50 dark:hover:bg-gray-800 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 cursor-pointer select-none shadow-sm hover:shadow-md"
      onClick={(e) => {
        e.stopPropagation();
        onClick(character);
      }}
    >
      <div className="relative h-16 w-16 flex-shrink-0 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden ring-2 ring-transparent group-hover:ring-indigo-500 transition-all border border-gray-200 dark:border-gray-600">
        {character.avatarUrl ? (
          <img src={character.avatarUrl} alt={character.name} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-lg text-gray-400 font-bold bg-gray-100 dark:bg-gray-900">
             {character.isGenerating ? (
               <svg className="animate-spin h-8 w-8 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
             ) : (
               character.name.charAt(0).toUpperCase()
             )}
          </div>
        )}
      </div>
      
      <div className="flex-1 min-w-0">
        <p className="text-lg font-bold text-gray-900 dark:text-white truncate mb-1">{character.name}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-[200px]">{character.description}</p>
      </div>
      
      {!character.avatarUrl && !character.isGenerating && (
         <div className="absolute -top-2 -right-2 bg-indigo-600 rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm border border-white/20">
           <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-white">
             <path fillRule="evenodd" d="M12 3.75a.75.75 0 01.75.75v6.75h6.75a.75.75 0 010 1.5h-6.75v6.75a.75.75 0 01-1.5 0v-6.75H4.5a.75.75 0 010-1.5h6.75V4.5a.75.75 0 01.75-.75z" clipRule="evenodd" />
           </svg>
         </div>
      )}
    </div>
  );
};