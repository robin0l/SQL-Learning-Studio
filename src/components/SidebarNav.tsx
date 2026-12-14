import {
  BarChart3,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Database,
  FolderKanban,
  LayoutDashboard,
  Moon,
  Settings,
  Sun,
  Trophy,
} from 'lucide-react';
import { useApp, type NavSection } from '../state/AppContext';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'studio', label: 'SQL Studio', icon: Database },
  { id: 'mentor', label: 'AI Mentor', icon: Bot },
  { id: 'curriculum', label: 'Learning Path', icon: BookOpen },
  { id: 'challenges', label: 'Practice Challenges', icon: Trophy },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'progress', label: 'My Progress', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function SidebarNav({
  collapsed,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const { activeNav, setActiveNav, activeDatabase, settings, updateSettings } = useApp();

  return (
    <aside
      className={`flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0F172A] transition-all duration-150 ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      {/* Brand header */}
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-200 dark:border-slate-800/80">
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 truncate">
              SQL Learning Studio
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              SQLite 3 · Local Engine
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom Workspace Controls */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
        {!collapsed && activeDatabase && (
          <div className="px-2 py-1.5 rounded bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Active Database</div>
            <div className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
              {activeDatabase}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() =>
            void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-4 h-4 shrink-0" />
          ) : (
            <Moon className="w-4 h-4 shrink-0" />
          )}
          {!collapsed && (
            <span>{settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          )}
        </button>
      </div>
    </aside>
  );
}
