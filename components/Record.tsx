import React, { useState, useRef, useEffect } from 'react';
import { Player, GameMode } from '../types';
import { supabase } from '../supabaseClient';

const Record: React.FC = () => {
  // 1. 获取当前时间（精确到小时）
  const getInitialDateTime = () => {
    const now = new Date();
    now.setMinutes(0);
    now.setSeconds(0);
    now.setMilliseconds(0);
    // 转换为 yyyy-MM-ddThh:mm 格式供 input 使用
    const offset = now.getTimezoneOffset() * 60000;
    const localISOTime = new Date(now.getTime() - offset).toISOString().slice(0, 16);
    return localISOTime;
  };

  // 状态管理
  const [gameDate, setGameDate] = useState(getInitialDateTime());
  const [gameMode, setGameMode] = useState<GameMode>('Offline');
  const [activePlayers, setActivePlayers] = useState<Player[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [playerSearch, setPlayerSearch] = useState('');
  const [notes, setNotes] = useState('');

  const dateInputRef = useRef<HTMLInputElement>(null);

  // Fetch players from Supabase
  useEffect(() => {
    const fetchPlayers = async () => {
      const { data, error } = await supabase
        .from('players')
        .select('*')
        .order('id');

      if (error) {
        console.error('Error fetching players:', error);
      } else {
        setAllPlayers(data || []);

        // Load persist active players
        const savedPlayers = localStorage.getItem('lastActivePlayers');
        let restored = false;

        if (savedPlayers && data) {
          try {
            const parsedIds = JSON.parse(savedPlayers);
            if (Array.isArray(parsedIds)) {
              // Maintain order from saved list
              const orderedRestored = parsedIds.map(id => data.find(p => p.id === id)).filter(Boolean) as Player[];

              if (orderedRestored.length > 0) {
                setActivePlayers(orderedRestored);
                const initialScores: Record<string, number> = {};
                orderedRestored.forEach(p => initialScores[p.id] = 0);
                setScores(initialScores);
                restored = true;
              }
            }
          } catch (e) {
            console.warn("Failed to parse saved players", e);
          }
        }

        // Default fallback if no saved players or parsing failed
        if (!restored && data && data.length >= 4) {
          const initialActive = data.slice(0, 4);
          setActivePlayers(initialActive);
          const initialScores: Record<string, number> = {};
          initialActive.forEach(p => initialScores[p.id] = 0);
          setScores(initialScores);
        }
      }
    };

    fetchPlayers();
  }, []);

  // 5. 实时计算总和
  const total = Object.values(scores).reduce((acc: number, curr: number) => acc + curr, 0);

  const handleScoreChange = (id: string, val: string) => {
    const num = parseInt(val) || 0;
    setScores(prev => ({ ...prev, [id]: num }));
  };

  // 添加玩家逻辑
  const addNewPlayerToGame = (player: Player) => {
    if (activePlayers.find(p => p.id === player.id)) return;
    setActivePlayers(prev => [...prev, player]);
    setScores(prev => ({ ...prev, [player.id]: 0 }));
    setShowAddModal(false);
    setPlayerSearch('');
  };

  const createNewPlayer = async () => {
    if (!newPlayerName.trim()) return;
    const newId = `user_${Date.now()}`;
    const newPlayer = {
      id: newId,
      name: newPlayerName,
      initials: newPlayerName.slice(0, 2).toUpperCase(),
      rank: 'Unranked'
    };

    const { data, error } = await supabase.from('players').insert([newPlayer]).select();

    if (error) {
      console.error('Error creating player:', error);
      alert('Failed to create player');
    } else if (data) {
      const created = data[0] as Player;
      setAllPlayers(prev => [...prev, created]);
      addNewPlayerToGame(created);
      setNewPlayerName('');
    }
  };



  const [saving, setSaving] = useState(false);

  const saveRecord = async () => {
    if (total !== 0) {
      alert("Cannot save: Scores must balance to zero.");
      return;
    }

    setSaving(true);
    console.log("Attempting to save game...");
    try {
      // 1. Create Game
      console.log("Inserting game data...", {
        date: gameDate.split('T')[0],
        timestamp: gameDate.split('T')[1],
        duration: '0 mins',
        mode: gameMode,
        notes: notes
      });

      const { data: gameData, error: gameError } = await supabase
        .from('games')
        .insert([{
          date: gameDate.split('T')[0],
          timestamp: gameDate.split('T')[1],
          duration: '0 mins', // Placeholder or calculation
          mode: gameMode,
          notes: notes
        }])
        .select();

      if (gameError) {
        console.error("Supabase Game Insert Error:", gameError);
        alert(`Failed to create game: ${gameError.message}`);
        throw gameError;
      }

      if (!gameData || gameData.length === 0) {
        console.error("No game returned after insert.");
        alert("Failed to create game: No data returned.");
        return;
      }

      const gameId = gameData[0].id;
      console.log("Game created. ID:", gameId);

      // 2. Create Participants
      const participants = activePlayers.map(p => ({
        game_id: gameId,
        player_id: p.id,
        score: scores[p.id] || 0
      }));

      console.log("Inserting participants...", participants);

      const { error: partError } = await supabase
        .from('game_participants')
        .insert(participants);

      if (partError) {
        console.error("Supabase Participants Insert Error:", partError);
        alert(`Failed to add players: ${partError.message}`);
        // Should probably delete the game if this fails?
        throw partError;
      }

      // Persist active players for next time
      try {
        const playerIds = activePlayers.map(p => p.id);
        localStorage.setItem('lastActivePlayers', JSON.stringify(playerIds));
      } catch (e) {
        console.warn("Failed to save active players to storage", e);
      }

      console.log("Save successful!");
      alert('Game Saved Successfully!');

      // Reset
      setScores({});
      activePlayers.forEach(p => setScores(prev => ({ ...prev, [p.id]: 0 })));
      setNotes('');

    } catch (err: any) {
      console.error('Error saving game:', err);
      // alert('Failed to save game. See console for details.');
    } finally {
      setSaving(false);
    }
  };


  const formatDisplayDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredPlayers = allPlayers.filter(p =>
    p.name.toLowerCase().includes(playerSearch.toLowerCase()) ||
    p.initials.toLowerCase().includes(playerSearch.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-screen px-4 pt-4 pb-32 gap-6 relative">
      <header className="flex items-center justify-between pb-2">
        <button className="text-primary font-medium p-2 -ml-2">Cancel</button>
        <h2 className="text-lg font-bold">New Game Record</h2>
        <div className="w-10"></div>
      </header>

      {/* Date and Game Mode */}
      <section className="bg-surface-dark rounded-xl overflow-hidden border border-white/5 divide-y divide-white/5">
        {/* 日期选择部分 */}
        <div
          className="flex items-center justify-between p-4 active:bg-white/5 cursor-pointer"
          onClick={() => dateInputRef.current?.showPicker()}
        >
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[20px]">calendar_today</span>
            </div>
            <span className="font-bold">Date Played</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <span className="text-sm">{formatDisplayDate(gameDate)}</span>
            <span className="material-symbols-outlined text-[18px]">expand_more</span>
            <input
              ref={dateInputRef}
              type="datetime-local"
              className="absolute opacity-0 pointer-events-none"
              value={gameDate}
              onChange={(e) => setGameDate(e.target.value)}
            />
          </div>
        </div>

        {/* Game Mode 部分 */}
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-400">
              <span className="material-symbols-outlined text-[20px]">layers</span>
            </div>
            <span className="font-bold">Game Mode</span>
          </div>
          <div className="flex bg-background-dark p-1 rounded-lg border border-white/5">
            <button
              onClick={() => setGameMode('Online')}
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${gameMode === 'Online' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-500'}`}
            >
              线上
            </button>
            <button
              onClick={() => setGameMode('Offline')}
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${gameMode === 'Offline' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-500'}`}
            >
              线下
            </button>
          </div>
        </div>
      </section>

      {/* Players and Scores */}
      <section className="flex flex-col gap-3">
        <div className="flex justify-between items-center px-1">
          <h3 className="font-bold">Players & Scores</h3>
          <button
            onClick={() => setShowAddModal(true)}
            className="text-primary text-xs font-bold flex items-center gap-1 bg-primary/10 px-3 py-1.5 rounded-full border border-primary/10 active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            Add Player
          </button>
        </div>

        <div className="bg-surface-dark rounded-xl border border-white/5 divide-y divide-white/5 overflow-hidden">
          {activePlayers.map((player, idx) => {
            const playerScore: number = Number(scores[player.id] ?? 0);
            return (
              <div key={player.id} className="flex items-center justify-between p-4 animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setActivePlayers(prev => prev.filter(p => p.id !== player.id));
                      const newScores = { ...scores };
                      delete newScores[player.id];
                      setScores(newScores);
                    }}
                    className="text-slate-600 hover:text-red-400"
                  >
                    <span className="material-symbols-outlined text-[16px]">remove_circle</span>
                  </button>
                  <div className="size-10 rounded-full overflow-hidden bg-white/10 shrink-0 flex items-center justify-center border border-white/5">
                    {player.avatar ? (
                      <img src={player.avatar} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400">{player.initials}</span>
                    )}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-sm">{player.name}</span>
                    {idx === 0 && <span className="text-[9px] text-primary font-bold uppercase tracking-widest">Dealer</span>}
                  </div>
                </div>
                <div className="w-24">
                  {/* 分数输入部分 */}
                  <input
                    type="number"
                    value={playerScore === 0 ? '' : playerScore}
                    placeholder="0"
                    onChange={(e) => handleScoreChange(player.id, e.target.value)}
                    className={`w-full bg-background-dark/30 rounded-lg border border-white/5 focus:ring-1 focus:ring-primary focus:border-primary text-right font-bold text-lg px-3 py-1.5 ${playerScore > 0 ? 'text-primary' : playerScore < 0 ? 'text-loss-red' : 'text-slate-500'}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-slate-500 px-1 italic">分数会自动汇总。正数代表赢，负数代表输。</p>
      </section>

      {/* Notes */}
      <section className="flex flex-col gap-2">
        <h3 className="font-bold text-xs uppercase tracking-widest text-slate-500">Notes</h3>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="备注..."
          className="w-full bg-surface-dark border-white/5 rounded-xl p-4 text-sm focus:ring-primary focus:border-primary min-h-[80px]"
        />
      </section>

      {/* Floating Balance Check Card */}
      <div className="fixed bottom-24 left-4 right-4 max-w-md mx-auto bg-surface-dark/95 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-2xl z-40">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-slate-500">Balance Check</span>
          <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border transition-colors ${total === 0 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
            <span className="material-symbols-outlined text-[16px] font-bold">{total === 0 ? 'check_circle' : 'error'}</span>
            <span className="text-xs font-bold">Total: {total > 0 ? `+${total}` : total}</span>
          </div>
        </div>
        <button
          onClick={saveRecord}
          disabled={total !== 0 || saving}
          className={`w-full h-12 rounded-xl flex items-center justify-center gap-2 font-bold transition-all ${total === 0 && !saving ? 'bg-primary shadow-lg shadow-primary/25 active:scale-95' : 'bg-slate-700 cursor-not-allowed opacity-50'}`}
        >
          {saving ? (
            <span className="animate-spin material-symbols-outlined">progress_activity</span>
          ) : (
            <span className="material-symbols-outlined">save</span>
          )}
          {saving ? 'Saving...' : 'Save Record'}
        </button>
      </div>

      {/* Add Player Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-background-dark/80 backdrop-blur-sm z-[60] flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-surface-dark border border-white/10 rounded-2xl p-6 shadow-2xl animate-in slide-in-from-bottom-8 duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold">Select Player</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-500 hover:text-white transition-colors">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="mb-4">
              <input
                type="text"
                placeholder="Search or Create..."
                value={playerSearch}
                onChange={e => {
                  setPlayerSearch(e.target.value);
                  setNewPlayerName(e.target.value);
                }}
                className="w-full bg-background-dark border-white/10 rounded-xl p-3 text-sm focus:ring-primary focus:border-primary text-white"
              />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 mb-4">
              {filteredPlayers.map(p => (
                <div
                  key={p.id}
                  onClick={() => addNewPlayerToGame(p)}
                  className="flex items-center gap-3 p-2 hover:bg-white/5 rounded-lg cursor-pointer"
                >
                  <div className="size-8 rounded-full bg-white/10 flex items-center justify-center text-xs">
                    {p.initials}
                  </div>
                  <span className="text-sm font-bold">{p.name}</span>
                </div>
              ))}
              {filteredPlayers.length === 0 && (
                <div className="text-center text-slate-500 text-sm py-4">
                  No players found. Capture "{newPlayerName}"?
                </div>
              )}
            </div>

            {filteredPlayers.length === 0 && (
              <button
                onClick={createNewPlayer}
                disabled={!newPlayerName.trim()}
                className="w-full h-12 bg-primary text-white rounded-xl font-bold active:scale-95 transition-transform disabled:opacity-50 disabled:active:scale-100"
              >
                Create "{newPlayerName}"
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Record;
