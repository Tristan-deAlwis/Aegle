/*
  # Add sleep times and meal calorie tracking

  1. Modified Tables
    - `health_entries`
      - `sleep_time` (time, when the user fell asleep)
      - `wake_time` (time, when the user woke up)
      - `sleep_duration_minutes` (integer, calculated total sleep in minutes)
      - `meal_items` (jsonb, array of {name, calories} objects for calorie tracking)
      - `total_calories` (integer, sum of all meal item calories)

  2. Notes
    - sleep_duration_minutes is stored for easy querying/charting
    - meal_items stores structured data: [{name: string, calories: number}]
    - total_calories is a denormalized sum for dashboard queries
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'sleep_time'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN sleep_time time;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'wake_time'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN wake_time time;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'sleep_duration_minutes'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN sleep_duration_minutes integer CHECK (sleep_duration_minutes >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'meal_items'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN meal_items jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'total_calories'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN total_calories integer DEFAULT 0 CHECK (total_calories >= 0);
  END IF;
END $$;