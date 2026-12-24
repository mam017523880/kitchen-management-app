import React from 'react';
import { SUPPORTED_LANGUAGES } from '../i18n';
import type { Language } from '../types';

interface LanguageToggleProps {
  value: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ value, onChange, compact }) => {
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80"
    >
      {SUPPORTED_LANGUAGES.map((lang) => {
        const active = value === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => onChange(lang.code)}
            aria-pressed={active}
            className={`${
              compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
            } font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {lang.label}
          </button>
        );
      })}
    </div>
  );
};
