/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import QAInterface from '@/components/QAInterface';
import { useState, useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(true);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  return (
    <div className="min-h-screen font-sans relative text-slate-900 dark:text-neutral-50 transition-colors duration-300">
      {/* Background Color Layer */}
      <div className="fixed inset-0 w-full h-full bg-background -z-20 transition-colors duration-300" />

      {/* Theme Toggle Button */}
      <button
        onClick={() => setIsDarkMode(!isDarkMode)}
        className="fixed bottom-6 right-6 z-50 p-3 bg-white/20 dark:bg-neutral-800 hover:bg-white/30 dark:hover:bg-neutral-700 backdrop-blur-md border border-slate-200/30 dark:border-neutral-700 rounded-full shadow-xl transition-all flex items-center justify-center text-slate-800 dark:text-neutral-200"
        aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
        title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDarkMode ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
      </button>

      {/* Main Content */}
      <div className="relative z-10 min-h-screen">
        <QAInterface />
      </div>
    </div>
  );
}

