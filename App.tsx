import React, { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import History from './components/History';
import Ranking from './components/Ranking';
import Record from './components/Record';
import { TabType } from './types';
import { isConfigured } from './supabaseClient';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('stats');

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-background-dark text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface-dark border border-white/10 rounded-2xl p-8 shadow-2xl">
          <div className="flex justify-center mb-6">
            <div className="p-4 rounded-full bg-red-500/10 text-red-500">
              <span className="material-symbols-outlined text-4xl">warning</span>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-center mb-2">Configuration Required</h1>
          <p className="text-slate-400 text-center mb-6 text-sm">
            Please connect your Supabase backend to continue.
          </p>

          <div className="bg-black/30 rounded-lg p-4 mb-6 font-mono text-xs overflow-x-auto border border-white/5">
            <p className="text-slate-500 mb-2"># Create .env file in project root</p>
            <p className="text-primary">VITE_SUPABASE_URL=...</p>
            <p className="text-primary">VITE_SUPABASE_ANON_KEY=...</p>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl transition-all active:scale-95"
          >
            I've Added It, Reload
          </button>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'stats': return <Dashboard />;
      case 'history': return <History />;
      case 'ranking': return <Ranking />;
      case 'record': return <Record />;
      default: return <Dashboard />;
    }
  };

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}
    </Layout>
  );
};

export default App;
