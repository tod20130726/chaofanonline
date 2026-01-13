import React, { useEffect, useState } from 'react';
import { getSeasonInfo } from '../constants';
import { supabase } from '../supabaseClient';
import { GameRecord, Player } from '../types';

const History: React.FC = () => {
  const { currentSeason } = getSeasonInfo();
  const [games, setGames] = useState<GameRecord[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      // Fetch Players
      const { data: playersData } = await supabase.from('players').select('*');
      if (playersData) setPlayers(playersData);

      // Fetch Games with participants
      const { data: gamesData, error } = await supabase
        .from('games')
        .select(`
          *,
          game_participants (
            player_id,
            score
          )
        `)
        .order('date', { ascending: false })
        .order('timestamp', { ascending: false });

      if (error) {
        console.error('Error fetching games:', error);
      } else if (gamesData) {
        // Transform to match GameRecord type
        const formattedGames: GameRecord[] = gamesData.map((g: any) => ({
          id: g.id,
          date: g.date, // format if needed, but DB date string usually works
          timestamp: g.timestamp,
          duration: g.duration,
          participants: g.game_participants.map((gp: any) => ({
            playerId: gp.player_id,
            score: gp.score
          })),
          mode: g.mode
        }));
        setGames(formattedGames);
      }
      setLoading(false);
    };

    fetchData();
  }, []);


  const deleteGame = async (gameId: string) => {
    // 1. Confirm dialog
    if (!window.confirm("Are you sure you want to delete this record? This cannot be undone.")) {
      return;
    }

    // 2. Optimistic UI update mostly or set loading? Let's just do request then update.
    try {
      const { error } = await supabase.from('games').delete().eq('id', gameId);
      if (error) throw error;

      // 3. Update State
      setGames(prev => prev.filter(g => g.id !== gameId));
      alert("Record deleted successfully.");

    } catch (err: any) {
      console.error("Error deleting game:", err);
      alert(`Failed to delete record: ${err.message}`);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="sticky top-0 z-20 bg-background-dark/95 backdrop-blur-md border-b border-white/5 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Recent Games</h2>
          <div className="flex items-center gap-2">
            <button className="p-2 rounded-full hover:bg-white/5"><span className="material-symbols-outlined">search</span></button>
            <button className="p-2 rounded-full hover:bg-white/5"><span className="material-symbols-outlined">tune</span></button>
          </div>
        </div>
        <div className="mt-4 flex gap-3">
          <div className="px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20">
            <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Season {currentSeason}</span>
          </div>
        </div>
      </header>

      <div className="px-4 pt-6 flex flex-col gap-8">
        <section>
          <h3 className="text-lg font-bold mb-4">Recent Records</h3>
          {loading ? (
            <div className="text-slate-500 text-center py-8">Loading records...</div>
          ) : games.length === 0 ? (
            <div className="text-slate-500 text-center py-8">No games recorded yet.</div>
          ) : (
            <div className="flex flex-col gap-4">
              {games.map((game, i) => (
                <GameCard
                  key={game.id}
                  game={game}
                  players={players}
                  isHighlighted={i === 0}
                  onDelete={deleteGame}
                />
              ))}
            </div>
          )}
        </section>

        <section className="opacity-60 grayscale">
          <h3 className="text-lg font-bold mb-4">Historical Archive</h3>
          <div className="flex flex-col gap-4">
            <div className="p-12 text-center text-slate-500 border border-dashed border-white/10 rounded-xl">
              Historical data archived
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

const GameCard: React.FC<{
  game: GameRecord;
  players: Player[];
  isHighlighted?: boolean;
  onDelete: (id: string) => void;
}> = ({ game, players, isHighlighted, onDelete }) => (
  <article className="bg-surface-dark rounded-xl p-4 border border-white/5 relative overflow-hidden group">
    {isHighlighted && <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>}

    {/* Delete Button (visible on hover or always visible on mobile if needed, usually cleaner to show always or easy access) */}
    <button
      onClick={() => onDelete(game.id)}
      className="absolute top-2 right-2 p-1.5 rounded-full text-slate-600 hover:text-red-500 hover:bg-red-500/10 transition-colors z-10"
      title="Delete Record"
    >
      <span className="material-symbols-outlined text-[18px]">delete</span>
    </button>

    <div className="flex justify-between items-start mb-4 pr-8">
      <div>
        <p className="text-sm font-bold">{game.date}</p>
        <div className="flex items-center gap-2">
          <p className="text-[10px] text-slate-500 font-medium">{game.timestamp}</p>
          {game.mode && <span className="text-[9px] bg-white/5 px-1.5 rounded text-slate-400">{game.mode}</span>}
        </div>
      </div>
      <div className="flex items-center gap-1 bg-white/5 px-2 py-1 rounded text-[10px] text-slate-400 font-bold">
        <span className="material-symbols-outlined text-[14px]">schedule</span>
        {game.duration || 'N/A'}
      </div>
    </div>
    <div className="grid grid-cols-4 gap-2">
      {game.participants.map((p) => {
        const player = players.find(pl => pl.id === p.playerId);
        return (
          <div key={p.playerId} className="flex flex-col items-center gap-1">
            <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-xs ${p.score > 0 ? 'bg-gradient-to-br from-primary to-blue-600 shadow-lg shadow-primary/20' : 'bg-white/10 text-slate-400'}`}>
              {player?.avatar ? (
                <img src={player.avatar} className="w-full h-full object-cover rounded-full" alt={player.initials} />
              ) : (
                player?.initials || '??'
              )}
            </div>
            <span className="text-[10px] font-medium truncate w-full text-center text-slate-400">{player?.name || 'Anon'}</span>
            <span className={`text-xs font-bold ${p.score > 0 ? 'text-primary' : 'text-loss-red'}`}>
              {p.score > 0 ? `+${p.score}` : p.score}
            </span>
          </div>
        );
      })}
    </div>
  </article>
);

export default History;
