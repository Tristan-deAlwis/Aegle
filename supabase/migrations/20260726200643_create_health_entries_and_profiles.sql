/*
# Create health_entries and profiles tables

1. New Tables
  - `health_entries`
    - `id` (uuid, primary key)
    - `user_id` (uuid, references auth.users, defaults to auth.uid())
    - `entry_date` (date, the day this entry is for)
    - `sleep_score` (integer 0-100, subjective sleep quality)
    - `sleep_time` (time, when user fell asleep)
    - `wake_time` (time, when user woke up)
    - `sleep_duration_minutes` (integer, calculated total sleep)
    - `sleep_notes` (text, notes about sleep)
    - `meals` (text, markdown notes about meals)
    - `meal_items` (jsonb, array of {name, calories} objects)
    - `total_calories` (integer, sum of meal item calories)
    - `mood` (integer 1-10, subjective mood)
    - `mental_mood` (integer 1-10, mental clarity)
    - `stress_level` (integer 1-10, stress level)
    - `heart_rate_variability` (integer, HRV in ms)
    - `bone_density` (numeric, T-score)
    - `energy_level` (integer 1-10, energy level)
    - `water_intake` (numeric, liters of water)
    - `exercise_minutes` (integer, total exercise minutes)
    - `exercise_items` (jsonb, array of {name, calories_burned} objects)
    - `total_calories_burned` (integer, sum of calories burned)
    - `notes` (text, markdown general notes)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)
  - `profiles`
    - `id` (uuid, primary key, references auth.users)
    - `username` (text, unique case-insensitive)
    - `theme` (text, 'light' or 'dark', defaults to 'light')
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

2. Security
  - Enable RLS on both tables.
  - `health_entries`: owner-scoped CRUD — each authenticated user can only access their own rows (auth.uid() = user_id).
  - `profiles`: owner-scoped select/insert/update — each authenticated user can only access their own profile row.

3. Notes
  - `user_id` defaults to auth.uid() so frontend inserts that omit user_id still satisfy the INSERT policy.
  - Username uniqueness is enforced case-insensitively via a unique index on lower(username).
  - One entry per user per day is enforced via a unique index on (user_id, entry_date).
*/

CREATE TABLE IF NOT EXISTS health_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  sleep_score integer CHECK (sleep_score >= 0 AND sleep_score <= 100),
  sleep_time time,
  wake_time time,
  sleep_duration_minutes integer CHECK (sleep_duration_minutes >= 0),
  sleep_notes text DEFAULT '',
  meals text DEFAULT '',
  meal_items jsonb DEFAULT '[]'::jsonb,
  total_calories integer DEFAULT 0 CHECK (total_calories >= 0),
  mood integer CHECK (mood >= 1 AND mood <= 10),
  mental_mood integer CHECK (mental_mood >= 1 AND mental_mood <= 10),
  stress_level integer CHECK (stress_level >= 1 AND stress_level <= 10),
  heart_rate_variability integer CHECK (heart_rate_variability >= 0),
  bone_density numeric,
  energy_level integer CHECK (energy_level >= 1 AND energy_level <= 10),
  water_intake numeric CHECK (water_intake >= 0),
  exercise_minutes integer CHECK (exercise_minutes >= 0),
  exercise_items jsonb DEFAULT '[]'::jsonb,
  total_calories_burned integer DEFAULT 0 CHECK (total_calories_burned >= 0),
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS health_entries_user_date_idx
  ON health_entries (user_id, entry_date);

CREATE INDEX IF NOT EXISTS health_entries_user_date_query_idx
  ON health_entries (user_id, entry_date DESC);

ALTER TABLE health_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_entries" ON health_entries;
CREATE POLICY "select_own_entries" ON health_entries FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_entries" ON health_entries;
CREATE POLICY "insert_own_entries" ON health_entries FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_entries" ON health_entries;
CREATE POLICY "update_own_entries" ON health_entries FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_entries" ON health_entries;
CREATE POLICY "delete_own_entries" ON health_entries FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx
  ON profiles (lower(username));

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete_own_profile" ON profiles;
CREATE POLICY "delete_own_profile" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = id);
