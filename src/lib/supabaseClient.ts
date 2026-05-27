import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface GameSession {
  id?: string;
  score: number;
  survival_time: number;
  zombies_killed: number;
  created_at?: string;
}

export async function insertGameSession(session: Omit<GameSession, 'id' | 'created_at'>) {
  try {
    const { error } = await supabase
      .from('game_sessions')
      .insert([session]);
    if (error) console.error('Telemetry insert failed:', error.message);
  } catch (e) {
    console.error('Telemetry error:', e);
  }
}
