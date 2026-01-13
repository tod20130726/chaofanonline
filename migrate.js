
import fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config();
dotenv.config({ path: '.env.local' });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const PLAYER_MAP = {
    '师父': 'sf',
    '标哥': 'bg',
    '陈引': 'cy',
    '蛋皇': 'dh',
    'Peng': 'pg',
    'momo': 'mo',
    '小猪': 'xz',
    '张钱钱': 'zq',
    '菜菜': 'cc',
    '波波': 'bb',
    '静哥': 'jg'
};

const FILE_PATH = path.join(process.cwd(), 'scores.txt');

async function migrate() {
    console.log('Starting migration...');

    // 1. Read File
    const content = fs.readFileSync(FILE_PATH, 'utf-8');
    const lines = content.split('\n').map(line => line.trim());

    const games = [];
    let currentGame = null;

    // 2. Parse File
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;

        // Detect Date (Start of Block)
        if (line.match(/^\d{4}\/\d{1,2}\/\d{1,2}$/)) {
            if (currentGame) {
                games.push(currentGame);
            }

            const dateParts = line.split('/');
            // Pad month/day with 0
            const y = dateParts[0];
            const m = dateParts[1].padStart(2, '0');
            const d = dateParts[2].padStart(2, '0');

            currentGame = {
                date: `${y}-${m}-${d}`,
                participants: []
            };

            // Skip next line if it is "姓名 得分" header
            if (lines[i + 1] && lines[i + 1].includes('姓名')) {
                i++;
            }
        }
        else if (currentGame) {
            // Parse Player Score: "Name \t Score" or "Name Score"
            // Split by whitespace
            const parts = line.split(/\s+/);
            if (parts.length >= 2) {
                const name = parts[0];
                const score = parseInt(parts[1]);
                const playerId = PLAYER_MAP[name];

                if (playerId && !isNaN(score)) {
                    currentGame.participants.push({
                        player_id: playerId,
                        score: score
                    });
                } else if (!playerId) {
                    console.warn(`Unknown player name: ${name} on date ${currentGame.date}`);
                }
            }
        }
    }
    // Push last game
    if (currentGame) games.push(currentGame);

    console.log(`Parsed ${games.length} games.`);

    // 3. Clear Database
    console.log('Clearing existing games...');
    const { error: clearError } = await supabase.from('games').delete().neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
    if (clearError) {
        console.error('Error clearing games:', clearError);
        return;
    }

    // 4. Insert Data
    console.log('Inserting new data...');

    for (const game of games) {
        // Validate sum is 0 (optional, but good for integrity)
        const sum = game.participants.reduce((acc, p) => acc + p.score, 0);
        if (sum !== 0) {
            console.warn(`Warning: Game on ${game.date} has checksum ${sum}! Saving anyway.`);
        }

        // Insert Game
        const { data: gData, error: gError } = await supabase
            .from('games')
            .insert([{
                date: game.date,
                timestamp: '00:00', // Default time
                duration: '0 mins',
                mode: 'Offline', // Assumed
                notes: 'Imported from scores.txt'
            }])
            .select();

        if (gError) {
            console.error(`Error inserting game ${game.date}:`, gError);
            continue;
        }

        const gameId = gData[0].id;

        // Insert Participants
        const participants = game.participants.map(p => ({
            game_id: gameId,
            player_id: p.player_id,
            score: p.score
        }));

        const { error: pError } = await supabase.from('game_participants').insert(participants);
        if (pError) {
            console.error(`Error inserting participants for game ${gameId}:`, pError);
        }
    }

    console.log('Migration complete!');
}

migrate().catch(console.error);
