
export type TabType = 'stats' | 'history' | 'ranking' | 'record';
export type GameMode = 'Online' | 'Offline';

export interface Player {
  id: string;
  name: string;
  avatar?: string;
  initials: string;
  rank?: string;
  isCurrentUser?: boolean;
}

export interface GameParticipant {
  playerId: string;
  score: number;
}

export interface GameRecord {
  id: string;
  date: string;
  timestamp: string;
  duration: string;
  participants: GameParticipant[];
  notes?: string;
  mode?: GameMode;
}

export interface LeaderboardPlayer extends Player {
  winLoss: string;
  games: number;
  totalScore: number;
  rankIconColor?: string;
}
