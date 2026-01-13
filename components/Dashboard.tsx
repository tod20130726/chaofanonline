import React, { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { getSeasonInfo } from '../constants';
import { Player } from '../types';
import { supabase } from '../supabaseClient';

const Dashboard: React.FC = () => {
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const { currentSeason } = getSeasonInfo();

  // Stats State
  const [stats, setStats] = useState({
    netScore: 0,
    best: 0,
    games: 0,
    avgDuration: 0,
    trend: [] as { value: number }[],
    performance: [] as { name: string, value: number, color: string }[],
    winRate: 0,
    streak: 0,
    lastGames: [] as boolean[] // true = win
  });

  // Fetch Players on Mount
  useEffect(() => {
    const fetchPlayers = async () => {
      // 1. Fetch All Players
      const { data: allPlayers } = await supabase.from('players').select('*');

      // 2. Fetch Active Player IDs (distinct)
      // Since supabase js distinct is tricky on relations, let's just fetch all participant IDs distinct?
      // Or safer: fetch all participants and setify. Data volume is low.
      const { data: participants } = await supabase.from('game_participants').select('player_id');

      if (allPlayers && participants) {
        const activeIds = new Set(participants.map(p => p.player_id));

        // Filter players who have at least one game record
        const activePlayerList = allPlayers.filter(p => activeIds.has(p.id));

        if (activePlayerList.length > 0) {
          setPlayers(activePlayerList);
          // Default to 'sf' if active, else first active
          const sf = activePlayerList.find(p => p.id === 'sf');
          setSelectedPlayer(sf || activePlayerList[0]);
        } else {
          // Fallback if NO active players (fresh db) to show all or empty
          setPlayers([]);
          setSelectedPlayer(null);
        }
      }
    };
    fetchPlayers();
  }, []);

  // Fetch Stats when selectedPlayer changes
  useEffect(() => {
    if (!selectedPlayer) return;

    const fetchStats = async () => {
      // Get all games for this player
      const { data } = await supabase
        .from('game_participants')
        .select(`
                score,
                games (
                    id,
                    date,
                    duration
                )
            `)
        .eq('player_id', selectedPlayer.id)
        .order('created_at', { ascending: true }); // Get chronological for streak/trend

      if (data) {
        // Filter for Current Season only
        const seasonData = data.filter(item => {
          const gameDateStr = (item.games as any)?.date;
          if (!gameDateStr) return false;

          const gDate = new Date(gameDateStr);
          const month = gDate.getMonth();
          const year = gDate.getFullYear();
          // Season Logic (same as Ranking)
          // S1: Apr(3) - Sep(8)
          const isS1 = month >= 3 && month <= 8;
          const gSeason = isS1 ? `${year} S1` : `${month <= 2 ? year - 1 : year} S2`;

          return gSeason === currentSeason;
        });

        let netScore = 0;
        let best = 0;
        let winCount = 0;
        let lossCount = 0;
        let totalDuration = 0;

        // Use seasonData instead of data for calculations
        const processData = seasonData;

        // ... stats variables init ...

        const trendData: { value: number }[] = [];
        const lastGamesCalc: boolean[] = [];

        let currentStreak = 0;

        processData.forEach(item => {
          const score = item.score;
          netScore += score;
          if (score > best) best = score;

          if (score > 0) winCount++;
          else if (score < 0) lossCount++;

          // Duration
          // Assuming item.games is a single object because it's many-to-one from participant to game? 
          // Supabase returns array if multiple matches, but here id is foreign key so it should be object.
          // Wait, Supabase JS returns array if relationship is one-to-many, object if many-to-one?
          // Actually select('games(*)') on a participant usually returns an object or null because it belongs to ONE game.
          // Typescript might complain, let's cast as necessary or check.
          const gameDurationStr = (item.games as any)?.duration || "0";
          const durMatch = gameDurationStr.match(/(\d+)/);
          if (durMatch) totalDuration += parseInt(durMatch[1]);

          trendData.push({ value: score });

          // Streak Logic
          const isWin = score > 0;
          lastGamesCalc.push(isWin); // Chronological push

          // Simple streak calculation (consecutive wins)
          // Or just consecutive result direction? Usually streak implies Wins.
          if (isWin) {
            currentStreak++;
          } else {
            currentStreak = 0;
          }
        });

        // Trend: Last 10 games
        const trend = trendData.slice(-10);

        // Last 5 games (visual circles), we need reverse chronological for display usually?
        // UI shows left-to-right history? Or most recent?
        // The UI code looped `lastGames` and rendered dots. 
        // Usually left is oldest, right is newest? Or reverse.
        // Let's take last 5.
        const lastGames = lastGamesCalc.slice(-5);

        const gamesCount = processData.length;
        const avgDuration = gamesCount > 0 ? Math.round(totalDuration / gamesCount) : 0;
        const winRate = gamesCount > 0 ? Math.round((winCount / gamesCount) * 100) : 0;

        setStats({
          netScore,
          best,
          games: gamesCount,
          avgDuration,
          trend,
          performance: [
            { name: 'Wins', value: winRate, color: '#13a4ec' },
            { name: 'Losses', value: 100 - winRate, color: '#1a262d' }
          ],
          winRate,
          streak: currentStreak,
          lastGames
        });
      }
    };

    fetchStats();
  }, [selectedPlayer]);


  if (!selectedPlayer) return <div className="p-10 text-center text-slate-500">Loading Dashboard...</div>;

  return (
    <div className="flex flex-col gap-6 pt-4">
      {/* Main Header */}
      <header className="flex items-center justify-between px-5 py-2 sticky top-0 bg-background-dark/80 backdrop-blur-md z-30">
        <button className="p-2 -ml-2 rounded-full hover:bg-white/5"><span className="material-symbols-outlined text-slate-400">menu</span></button>
        <h1 className="text-lg font-bold">Dashboard</h1>
        <button className="p-2 -mr-2 rounded-full hover:bg-white/5"><span className="material-symbols-outlined text-slate-400">notifications</span></button>
      </header>

      {/* 1. Player Selection Bar (Horizontal Scroll) */}
      <section className="px-5">
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pt-1">
          {players.map((player) => {
            const isSelected = selectedPlayer.id === player.id;
            return (
              <button
                key={player.id}
                onClick={() => setSelectedPlayer(player)}
                className="flex flex-col items-center gap-2 flex-shrink-0 transition-transform active:scale-95"
              >
                <div className={`relative p-0.5 rounded-full transition-all duration-300 ${isSelected ? 'ring-2 ring-primary ring-offset-2 ring-offset-background-dark scale-110' : 'ring-1 ring-white/10 grayscale opacity-60'}`}>
                  <div className="w-14 h-14 rounded-full overflow-hidden bg-surface-dark border border-white/5 flex items-center justify-center">
                    {player.avatar ? (
                      <img src={player.avatar} className="w-full h-full object-cover" alt={player.name} />
                    ) : (
                      <span className="text-xs font-bold text-slate-500">{player.initials}</span>
                    )}
                  </div>
                </div>
                <span className={`text-[10px] font-bold transition-colors ${isSelected ? 'text-primary' : 'text-slate-500'}`}>
                  {player.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-6 px-5">
        {/* Profile Section */}
        <section className="bg-surface-dark rounded-2xl border border-white/5 p-4 animate-in fade-in zoom-in-95 duration-300">
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Player Profile</span>
                <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                  {selectedPlayer.rank || 'Rank B'}
                </span>
              </div>
              <h2 className="text-2xl font-bold">{selectedPlayer.name}</h2>
              <p className="text-xs text-slate-500 font-medium">{selectedPlayer.isCurrentUser ? 'Owner' : 'Pro Player'}</p>
            </div>
            <div className="relative">
              <div className="w-16 h-16 rounded-full p-1 bg-gradient-to-br from-primary to-purple-500 ring-2 ring-primary ring-offset-4 ring-offset-surface-dark shadow-lg shadow-primary/20">
                <div className="w-full h-full rounded-full overflow-hidden bg-surface-dark border-2 border-surface-dark">
                  {selectedPlayer.avatar ? (
                    <img className="w-full h-full object-cover" src={selectedPlayer.avatar} alt="avatar" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-bold text-xl">{selectedPlayer.initials}</div>
                  )}
                </div>
              </div>
              <div className="absolute -bottom-1 -right-1 bg-surface-dark rounded-full p-0.5">
                <span className="material-symbols-outlined text-primary text-[18px] bg-primary/10 rounded-full">verified</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 mt-4 border-t border-white/5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Session History</span>
              <div className="flex items-center gap-1.5">
                {stats.lastGames.map((win, i) => (
                  <div key={i} className={`w-2.5 h-2.5 rounded-full transition-colors duration-500 ${win ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]' : 'bg-rose-500/80'}`}></div>
                ))}
                {stats.lastGames.length === 0 && <span className="text-[10px] text-slate-600">No recent games</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 pl-4 border-l border-white/5">
              <div className="flex items-center gap-1.5 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/10">
                <span className="material-symbols-outlined text-emerald-500 text-[18px] animate-pulse">local_fire_department</span>
                <span className="text-xs font-bold text-emerald-400">{stats.streak} Streak</span>
              </div>
            </div>
          </div>
        </section>

        {/* Season Banner */}
        <section className="flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
            <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Live Stats</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Season {currentSeason}</h2>
          <p className="text-slate-500 text-xs font-medium">Real Data Integration</p>
        </section>

        {/* Stats Cards */}
        <section className="grid grid-cols-2 gap-3">
          <StatCard
            icon="leaderboard"
            color="text-primary"
            bgColor="bg-primary/10"
            value={`${stats.netScore > 0 ? '+' : ''}${stats.netScore}`}
            label="Net Score"
            accentColor="primary"
          />
          <StatCard
            icon="emoji_events"
            color="text-amber-500"
            bgColor="bg-amber-500/10"
            value={`+${stats.best}`}
            label="Personal Best"
            subLabel={currentSeason}
            accentColor="amber"
          />
          <StatCard
            icon="sports_esports"
            color="text-purple-500"
            bgColor="bg-purple-500/10"
            value={String(stats.games)}
            label="Total Games"
          />
          <StatCard
            icon="timer"
            color="text-orange-500"
            bgColor="bg-orange-500/10"
            value={`${stats.avgDuration}m`}
            label="Avg Duration"
          />
        </section>

        {/* Trend Chart */}
        <section className="bg-surface-dark rounded-2xl border border-white/5 p-5">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="font-bold">Performance Velocity</h3>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Trend Analytics</p>
            </div>
            <div className="flex items-center gap-1 text-primary bg-primary/10 px-2 py-1 rounded text-[10px] font-bold">
              <span className="material-symbols-outlined text-[14px]">insights</span>
              <span>Calculated</span>
            </div>
          </div>
          <div className="h-40 w-full relative">
            <div className="absolute top-1/2 w-full h-px border-t border-dashed border-white/10"></div>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.trend}>
                <Bar dataKey="value" radius={[2, 2, 2, 2]}>
                  {stats.trend.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.value > 0 ? '#13a4ec' : '#ef5350'} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};

interface StatCardProps {
  icon: string;
  color: string;
  bgColor: string;
  value: string;
  label: string;
  subLabel?: string;
  accentColor?: string;
}

const StatCard: React.FC<StatCardProps> = ({ icon, color, bgColor, value, label, subLabel, accentColor }) => (
  <div className="flex flex-col gap-3 p-4 bg-surface-dark rounded-2xl border border-white/5 relative overflow-hidden transition-all active:scale-[0.98]">
    {accentColor && (
      <div className={`absolute top-0 right-0 w-12 h-12 bg-gradient-to-br from-${accentColor}-500/20 to-transparent rounded-bl-full -mr-3 -mt-3`}></div>
    )}
    <div className={`w-9 h-9 rounded-full ${bgColor} flex items-center justify-center z-10`}>
      <span className={`material-symbols-outlined ${color} text-[18px]`}>{icon}</span>
    </div>
    <div className="z-10">
      <p className={`text-xl font-bold tracking-tight ${accentColor ? `text-${accentColor}-500` : ''}`}>{value}</p>
      <div className="flex items-center gap-2">
        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{label}</p>
        {subLabel && <span className="text-[8px] font-bold text-slate-400 bg-white/5 px-1.5 py-0.5 rounded">{subLabel}</span>}
      </div>
    </div>
  </div>
);

export default Dashboard;
