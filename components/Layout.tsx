
import React from 'react';
import { TabType } from '../types';

interface LayoutProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ activeTab, setActiveTab, children }) => {
  return (
    <div className="max-w-md mx-auto min-h-screen bg-background-dark flex flex-col relative overflow-hidden">
      {/* Content Area */}
      <main className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {children}
      </main>

      {/* Navigation Footer */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-surface-dark/95 backdrop-blur-lg border-t border-white/5 pb-8 pt-3 z-50">
        <div className="grid grid-cols-4 px-2">
          <NavItem 
            id="stats" 
            label="Stats" 
            icon="dashboard" 
            isActive={activeTab === 'stats'} 
            onClick={() => setActiveTab('stats')} 
          />
          <NavItem 
            id="history" 
            label="History" 
            icon="history" 
            isActive={activeTab === 'history'} 
            onClick={() => setActiveTab('history')} 
          />
          <NavItem 
            id="ranking" 
            label="Ranking" 
            icon="emoji_events" 
            isActive={activeTab === 'ranking'} 
            onClick={() => setActiveTab('ranking')} 
          />
          <NavItem 
            id="record" 
            label="Record" 
            icon="edit_square" 
            isActive={activeTab === 'record'} 
            onClick={() => setActiveTab('record')} 
          />
        </div>
      </nav>
    </div>
  );
};

interface NavItemProps {
  id: string;
  label: string;
  icon: string;
  isActive: boolean;
  onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ id, label, icon, isActive, onClick }) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center justify-center gap-1 transition-all duration-200 ${isActive ? 'text-primary' : 'text-slate-500'}`}
  >
    <span className={`material-symbols-outlined text-[26px] ${isActive ? 'fill-1' : ''}`}>
      {icon}
    </span>
    <span className={`text-[10px] ${isActive ? 'font-bold' : 'font-medium'}`}>{label}</span>
  </button>
);

export default Layout;
