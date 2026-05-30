/*
  # Add exercise items tracking

  1. Modified Tables
    - `health_entries`
      - `exercise_items` (jsonb, array of {name, calories_burned} for individual exercises)
      - `total_calories_burned` (integer, sum of calories burned from exercises)

  2. Notes
    - exercise_items stores structured data: [{name: string, calories_burned: number}]
    - total_calories_burned is a denormalized sum for dashboard queries
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'exercise_items'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN exercise_items jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'health_entries' AND column_name = 'total_calories_burned'
  ) THEN
    ALTER TABLE health_entries ADD COLUMN total_calories_burned integer DEFAULT 0 CHECK (total_calories_burned >= 0);
  END IF;
END $$;