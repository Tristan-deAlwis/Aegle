export interface MealItem {
  name: string;
  calories: number;
}

export interface ExerciseItem {
  name: string;
  calories_burned: number;
}

export interface HealthEntry {
  id: string;
  user_id: string;
  entry_date: string;
  sleep_score: number | null;
  sleep_time: string | null;
  wake_time: string | null;
  sleep_duration_minutes: number | null;
  sleep_notes: string;
  meals: string;
  meal_items: MealItem[];
  total_calories: number;
  mood: number | null;
  mental_mood: number | null;
  stress_level: number | null;
  heart_rate_variability: number | null;
  bone_density: number | null;
  energy_level: number | null;
  water_intake: number | null;
  exercise_minutes: number | null;
  exercise_items: ExerciseItem[];
  total_calories_burned: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export type HealthEntryInput = Omit<HealthEntry, 'id' | 'user_id' | 'created_at' | 'updated_at'>;

export type TimeRange = 7 | 14 | 30 | 90;
