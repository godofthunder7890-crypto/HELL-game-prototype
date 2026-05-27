/*
  # Create game_sessions table for HELL game telemetry

  1. New Tables
    - `game_sessions`
      - `id` (uuid, primary key, auto-generated)
      - `score` (integer, default 0) — final score at game over
      - `survival_time` (integer, default 0) — total seconds survived
      - `zombies_killed` (integer, default 0) — total zombies killed
      - `created_at` (timestamptz, default now()) — session timestamp

  2. Security
    - Enable RLS on `game_sessions` table
    - Allow public INSERT (game has no auth, telemetry is write-only)
    - No SELECT/UPDATE/DELETE policies — data is write-only from client
*/

CREATE TABLE IF NOT EXISTS game_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  score integer NOT NULL DEFAULT 0,
  survival_time integer NOT NULL DEFAULT 0,
  zombies_killed integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE game_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public insert for game telemetry"
  ON game_sessions FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
