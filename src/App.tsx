import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AiMentorView } from './components/AiMentorView';
import { DashboardView } from './components/DashboardView';
import { LearningPathView } from './components/LearningPathView';
import { PracticeChallengesView } from './components/PracticeChallengesView';
import { ProgressView } from './components/ProgressView';
import { ProjectsView } from './components/ProjectsView';
import { SettingsView } from './components/SettingsView';
import { SidebarNav } from './components/SidebarNav';
import { SqlStudioView } from './components/SqlStudio/SqlStudioView';
import { AppProvider, useApp } from './state/AppContext';

function StudioShell() {
  const { ready, initError, activeNav } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  if (initError) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <div className="max-w-md space-y-3 text-center">
          <h1 className="font-display text-lg font-semibold text-rose-400">
            SQLite Engine Initialization Failed
          </h1>
          <p className="text-xs text-slate-300 font-mono">{initError}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0B1120] text-slate-200 gap-3 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
        <span>Loading local SQLite WebAssembly engine and databases...</span>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      <SidebarNav
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />
      <div className="flex-1 min-w-0 h-full overflow-hidden">
        {activeNav === 'dashboard' && <DashboardView />}
        {activeNav === 'studio' && <SqlStudioView />}
        {activeNav === 'mentor' && <AiMentorView />}
        {activeNav === 'curriculum' && <LearningPathView />}
        {activeNav === 'challenges' && <PracticeChallengesView />}
        {activeNav === 'projects' && <ProjectsView />}
        {activeNav === 'progress' && <ProgressView />}
        {activeNav === 'settings' && <SettingsView />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <StudioShell />
    </AppProvider>
  );
}
