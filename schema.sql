-- Create players table
CREATE TABLE players (
  id TEXT PRIMARY KEY, -- using text ID to support custom IDs or simple strings if needed, or UUID
  name TEXT NOT NULL,
  initials TEXT NOT NULL,
  rank TEXT,
  avatar TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create games table
CREATE TABLE games (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  timestamp TIME NOT NULL,
  duration TEXT,
  notes TEXT,
  mode TEXT CHECK (mode IN ('Online', 'Offline')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create game_participants table (junction table)
CREATE TABLE game_participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id UUID REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  player_id TEXT REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  score INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_participants ENABLE ROW LEVEL SECURITY;

-- Create policies (Start with public access for simplicity, can be tightened later)
CREATE POLICY "Public read access" ON players FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON players FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON players FOR UPDATE USING (true);

CREATE POLICY "Public read access" ON games FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON games FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON games FOR UPDATE USING (true);

CREATE POLICY "Public read access" ON game_participants FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON game_participants FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON game_participants FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON game_participants FOR DELETE USING (true);

-- Add delete policies for other tables too
CREATE POLICY "Public delete access" ON players FOR DELETE USING (true);
CREATE POLICY "Public delete access" ON games FOR DELETE USING (true);

-- Seed Data (from constants.tsx)
INSERT INTO players (id, name, initials, rank, avatar) VALUES
('sf', '师父', 'SF', 'Grandmaster', 'https://picsum.photos/seed/sf/200'),
('bg', '标哥', 'BG', 'Rank S', 'https://picsum.photos/seed/bg/200'),
('cy', '陈引', 'CY', 'Rank A', 'https://picsum.photos/seed/cy/200'),
('dh', '蛋皇', 'DH', 'Rank S', 'https://picsum.photos/seed/dh/200'),
('pg', 'Peng', 'PG', 'Rank A', NULL),
('mo', 'momo', 'MO', 'Rank B', NULL),
('xz', '小猪', 'XZ', 'Rank B', NULL),
('zq', '张钱钱', 'ZQ', 'Rank C', NULL),
('cc', '菜菜', 'CC', 'Rank C', NULL),
('bb', '波波', 'BB', NULL, NULL),
('jg', '静哥', 'JG', NULL, NULL);
