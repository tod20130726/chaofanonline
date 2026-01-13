import React, { useState, useMemo, useEffect } from 'react';
import { getSeasonInfo } from '../constants';
import { supabase } from '../supabaseClient';
import { LeaderboardPlayer, Player } from '../types';

const Ranking: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'current' | 'previous' | 'alltime'>('current');
  const [leaderboard, setLeaderboard] = useState<LeaderboardPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const seasonInfo = useMemo(() => getSeasonInfo(), []);

  useEffect(() => {
    const fetchRanking = async () => {
      setLoading(true);

      // 1. Fetch Players
      const { data: players } = await supabase.from('players').select('*');

      // 2. Fetch Games & Participants
      const { data: games } = await supabase
        .from('games')
        .select(`
            id,
            date,
            mode,
            game_participants (
                player_id,
                score
            )
        `);

      if (players && games) {
        // Calculate Stats
        const stats: Record<string, { wins: number; losses: number; games: number; score: number }> = {};

        players.forEach(p => {
          stats[p.id] = { wins: 0, losses: 0, games: 0, score: 0 };
        });

        // Filter games based on Active Tab
        const filteredGames = games.filter(g => {
          const gDate = new Date(g.date);
          const month = gDate.getMonth();
          const year = gDate.getFullYear();
          const isS1 = month >= 3 && month <= 8; // Apr-Sep
          const gSeason = isS1 ? `${year} S1` : `${month <= 2 ? year - 1 : year} S2`;

          if (activeTab === 'current') return gSeason === seasonInfo.currentSeason;
          if (activeTab === 'previous') return gSeason === seasonInfo.previousSeason;
          return true; // alltime
        });

        filteredGames.forEach(g => {
          g.game_participants.forEach((gp: any) => {
            if (!stats[gp.player_id]) stats[gp.player_id] = { wins: 0, losses: 0, games: 0, score: 0 };

            stats[gp.player_id].games += 1;
            stats[gp.player_id].score += gp.score;
            if (gp.score > 0) stats[gp.player_id].wins += 1;
            else if (gp.score < 0) stats[gp.player_id].losses += 1;
          });
        });

        // Transform to LeaderboardPlayer type
        const lbData: LeaderboardPlayer[] = players.map(p => {
          const s = stats[p.id];
          return {
            ...p,
            winLoss: `${s.wins}/${s.losses}`,
            games: s.games,
            totalScore: s.score,
            // Simple rank color logic based on rank string or dynamic
            rankIconColor: i => i < 3 ? ['text-yellow-400', 'text-slate-400', 'text-amber-700'][i] : undefined
          };
        }).filter(p => p.games > 0); // Hide players with 0 games

        // Sort by Total Score Descending
        lbData.sort((a, b) => b.totalScore - a.totalScore);

        setLeaderboard(lbData);
      }
      setLoading(false);
    };

    fetchRanking();
  }, [activeTab, seasonInfo]);


  const getActivePeriodLabel = () => {
    if (activeTab === 'current') return seasonInfo.currentSeason;
    if (activeTab === 'previous') return seasonInfo.previousSeason;
    return 'All Time';
  };

  const getActivePeriodRange = () => {
    if (activeTab === 'current') return seasonInfo.currentRange;
    if (activeTab === 'previous') return seasonInfo.previousRange;
    return '历史累计所有记录';
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="sticky top-0 z-20 bg-background-dark/95 backdrop-blur-md border-b border-white/5">
        <div className="flex items-center px-4 py-4">
          <button className="p-2 -ml-2 rounded-full hover:bg-white/5"><span className="material-symbols-outlined">arrow_back</span></button>
          <h2 className="flex-1 text-center pr-8 text-lg font-bold">Leaderboard</h2>
        </div>

        <div className="px-4 pb-4">
          <div className="flex h-12 rounded-xl bg-surface-dark p-1 gap-1">
            <button
              onClick={() => setActiveTab('current')}
              className={`flex-1 flex flex-col items-center justify-center rounded-lg transition-all ${activeTab === 'current' ? 'bg-background-dark shadow-sm text-primary' : 'text-slate-500 active:bg-white/5'}`}
            >
              <span className="text-[11px] font-bold">{seasonInfo.currentSeason}</span>
              <span className="text-[8px] opacity-60 uppercase font-bold">Current</span>
            </button>
            <button
              onClick={() => setActiveTab('previous')}
              className={`flex-1 flex flex-col items-center justify-center rounded-lg transition-all ${activeTab === 'previous' ? 'bg-background-dark shadow-sm text-primary' : 'text-slate-500 active:bg-white/5'}`}
            >
              <span className="text-[11px] font-bold">{seasonInfo.previousSeason}</span>
              <span className="text-[8px] opacity-60 uppercase font-bold">Previous</span>
            </button>
            <button
              onClick={() => setActiveTab('alltime')}
              className={`flex-1 flex flex-col items-center justify-center rounded-lg transition-all ${activeTab === 'alltime' ? 'bg-background-dark shadow-sm text-primary' : 'text-slate-500 active:bg-white/5'}`}
            >
              <span className="text-[11px] font-bold uppercase">All Time</span>
              <span className="text-[8px] opacity-60 uppercase font-bold">Overall</span>
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 flex justify-between items-center bg-primary/5 border-t border-white/5">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[14px]">event_note</span>
              <span className="text-[10px] font-bold text-primary uppercase tracking-widest">{getActivePeriodLabel()}</span>
            </div>
            <span className="w-1 h-1 rounded-full bg-slate-600"></span>
            <span className="text-[10px] text-slate-500 font-medium">{getActivePeriodRange()}</span>
          </div>
        </div>

        <div className="px-4 py-2 bg-white/5 flex items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest border-y border-white/5">
          <div className="w-8 text-center">#</div>
          <div className="flex-1 pl-3">Player</div>
          <div className="w-14 text-center">W/L</div>
          <div className="w-10 text-center">Gm</div>
          <div className="w-16 text-right">Score</div>
        </div>
      </header>

      <div className="flex flex-col pb-10">
        {loading ? (
          <div className="text-center py-8 text-slate-500">Calculating stats...</div>
        ) : leaderboard.length === 0 ? (
          <div className="text-center py-8 text-slate-500">No data for this period</div>
        ) : (
          leaderboard.map((p, i) => (
            <div
              key={p.id}
              className={`flex items-center px-4 py-4 border-b border-white/5 transition-colors active:bg-white/5 ${i < 3 ? 'bg-gradient-to-r from-primary/5 to-transparent' : ''}`}
            >
              <div className="w-8 flex justify-center shrink-0">
                {i < 3 ? (
                  <span className={`material-symbols-outlined ${i === 0 ? 'text-yellow-400' : i === 1 ? 'text-slate-400' : 'text-amber-700'} fill-1`}>emoji_events</span>
                ) : (
                  <span className="text-xs font-bold text-slate-600 tabular-nums">{i + 1}</span>
                )}
              </div>
              <div className="flex items-center flex-1 min-w-0 pl-3 gap-3">
                <div className={`size-10 rounded-full overflow-hidden shrink-0 border-2 ${i < 3 ? (i === 0 ? 'border-yellow-500/30' : i === 1 ? 'border-slate-400/30' : 'border-amber-700/30') : 'border-white/5'}`}>
                  {p.avatar ? (
                    <img className="w-full h-full object-cover" src={p.avatar} alt={p.name} />
                  ) : (
                    <div className="w-full h-full bg-surface-dark flex items-center justify-center text-xs font-bold text-slate-500">{p.initials}</div>
                  )}
                </div>
                <div className="flex flex-col truncate">
                  <span className="text-sm font-bold truncate">{p.name}</span>
                  {p.rank && <span className="text-[9px] font-bold text-primary uppercase tracking-widest">{p.rank}</span>}
                </div>
              </div>
              <div className="w-14 text-center text-xs font-medium text-slate-400 tabular-nums">{p.winLoss}</div>
              <div className="w-10 text-center text-xs font-medium text-slate-500 tabular-nums">{p.games}</div>
              <div className={`w-16 text-right text-sm font-bold tabular-nums ${p.totalScore > 0 ? 'text-primary' : 'text-loss-red'}`}>
                {p.totalScore > 0 ? `+${p.totalScore}` : p.totalScore}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Ranking;
