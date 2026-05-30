import { useState, useEffect, useRef, useCallback } from 'react';
import { format } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import type { HealthEntryInput, MealItem, ExerciseItem } from '../lib/types';
import {
  Moon, Utensils, Brain, Heart, Zap, Droplets,
  Dumbbell, ChevronLeft, ChevronRight, FileText, Bone,
  Plus, X, Clock, Check, Loader2
} from 'lucide-react';

interface DailyEntryFormProps {
  onSaved: () => void;
}

function Section({ title, icon, color, children }: { title: string; icon: React.ReactNode; color: string; children: React.ReactNode }) {
  const colorMap: Record<string, { light: string; dark: string }> = {
    blue: { light: 'bg-blue-50 border-blue-100 text-blue-700', dark: 'dark:bg-blue-950/50 dark:border-blue-900 dark:text-blue-400' },
    emerald: { light: 'bg-emerald-50 border-emerald-100 text-emerald-700', dark: 'dark:bg-emerald-950/50 dark:border-emerald-900 dark:text-emerald-400' },
    amber: { light: 'bg-amber-50 border-amber-100 text-amber-700', dark: 'dark:bg-amber-950/50 dark:border-amber-900 dark:text-amber-400' },
    rose: { light: 'bg-rose-50 border-rose-100 text-rose-700', dark: 'dark:bg-rose-950/50 dark:border-rose-900 dark:text-rose-400' },
    slate: { light: 'bg-slate-50 border-slate-100 text-slate-700', dark: 'dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-300' },
  };
  const c = colorMap[color] || colorMap.slate;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
      <div className={`flex items-center gap-2 px-5 py-3 border-b ${c.light} ${c.dark}`}>
        {icon}
        <h3 className="font-semibold">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function ScaleInput({ label, value, onChange, color, hideLabel }: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  color: string;
  hideLabel?: boolean;
}) {
  const colorClasses: Record<string, string> = {
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    rose: 'bg-rose-500',
  };

  return (
    <div>
      {!hideLabel && <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">{label} (1-10)</label>}
      <div className="flex gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(value === n ? null : n)}
            className={`flex-1 h-8 rounded text-xs font-medium transition-all ${
              value !== null && n <= value
                ? `${colorClasses[color] || 'bg-teal-500'} text-white`
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function calculateSleepDuration(sleepTime: string | null, wakeTime: string | null): number | null {
  if (!sleepTime || !wakeTime) return null;
  const [sh, sm] = sleepTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  let sleepMinutes = sh * 60 + sm;
  let wakeMinutes = wh * 60 + wm;
  if (wakeMinutes <= sleepMinutes) wakeMinutes += 24 * 60;
  return wakeMinutes - sleepMinutes;
}

function formatDuration(minutes: number | null): string {
  if (minutes === null) return '--';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

const inputClasses = 'w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg outline-none transition-colors';
const focusBlue = 'focus:ring-2 focus:ring-blue-400 focus:border-transparent';
const focusEmerald = 'focus:ring-2 focus:ring-emerald-400 focus:border-transparent';
const focusRose = 'focus:ring-2 focus:ring-rose-400 focus:border-transparent';
const focusSlate = 'focus:ring-2 focus:ring-slate-400 focus:border-transparent';

export function DailyEntryForm({ onSaved }: DailyEntryFormProps) {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [existingId, setExistingId] = useState<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HealthEntryInput | null>(null);

  const [form, setForm] = useState<HealthEntryInput>({
    entry_date: selectedDate,
    sleep_score: null,
    sleep_time: null,
    wake_time: null,
    sleep_duration_minutes: null,
    sleep_notes: '',
    meals: '',
    meal_items: [],
    total_calories: 0,
    mood: null,
    mental_mood: null,
    stress_level: null,
    heart_rate_variability: null,
    bone_density: null,
    energy_level: null,
    water_intake: null,
    exercise_minutes: null,
    exercise_items: [],
    total_calories_burned: 0,
    notes: '',
  });

  const [newMealName, setNewMealName] = useState('');
  const [newMealCal, setNewMealCal] = useState('');
  const [newExName, setNewExName] = useState('');
  const [newExCal, setNewExCal] = useState('');

  useEffect(() => {
    if (user) loadEntry(selectedDate);
  }, [selectedDate, user]);

  useEffect(() => {
    const duration = calculateSleepDuration(form.sleep_time, form.wake_time);
    if (duration !== form.sleep_duration_minutes) {
      setForm(prev => ({ ...prev, sleep_duration_minutes: duration }));
    }
  }, [form.sleep_time, form.wake_time]);

  const doSave = useCallback(async () => {
    if (!user || !formRef.current) return;
    setSaveStatus('saving');

    const currentForm = formRef.current;
    const totalCal = currentForm.meal_items.reduce((sum, item) => sum + item.calories, 0);
    const totalBurned = currentForm.exercise_items.reduce((sum, item) => sum + item.calories_burned, 0);

    const payload = {
      ...currentForm,
      user_id: user.id,
      entry_date: selectedDate,
      total_calories: totalCal,
      total_calories_burned: totalBurned,
      updated_at: new Date().toISOString(),
    };

    if (existingId) {
      await supabase.from('health_entries').update(payload).eq('id', existingId);
    } else {
      const { data } = await supabase.from('health_entries').insert(payload).select('id').maybeSingle();
      if (data) setExistingId(data.id);
    }

    setSaveStatus('saved');
    setTimeout(() => setSaveStatus('idle'), 2000);
    onSaved();
  }, [user, selectedDate, existingId, onSaved]);

  const triggerAutoSave = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      doSave();
    }, 1500);
  }, [doSave]);

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    triggerAutoSave();
  }, [form, triggerAutoSave]);

  const loadEntry = async (date: string) => {
    isFirstRender.current = true;
    const { data } = await supabase
      .from('health_entries')
      .select('*')
      .eq('user_id', user!.id)
      .eq('entry_date', date)
      .maybeSingle();

    if (data) {
      setExistingId(data.id);
      setForm({
        entry_date: data.entry_date,
        sleep_score: data.sleep_score,
        sleep_time: data.sleep_time || null,
        wake_time: data.wake_time || null,
        sleep_duration_minutes: data.sleep_duration_minutes,
        sleep_notes: data.sleep_notes || '',
        meals: data.meals || '',
        meal_items: data.meal_items || [],
        total_calories: data.total_calories || 0,
        mood: data.mood,
        mental_mood: data.mental_mood,
        stress_level: data.stress_level,
        heart_rate_variability: data.heart_rate_variability,
        bone_density: data.bone_density,
        energy_level: data.energy_level,
        water_intake: data.water_intake,
        exercise_minutes: data.exercise_minutes,
        exercise_items: data.exercise_items || [],
        total_calories_burned: data.total_calories_burned || 0,
        notes: data.notes || '',
      });
    } else {
      setExistingId(null);
      setForm({
        entry_date: date,
        sleep_score: null,
        sleep_time: null,
        wake_time: null,
        sleep_duration_minutes: null,
        sleep_notes: '',
        meals: '',
        meal_items: [],
        total_calories: 0,
        mood: null,
        mental_mood: null,
        stress_level: null,
        heart_rate_variability: null,
        bone_density: null,
        energy_level: null,
        water_intake: null,
        exercise_minutes: null,
        exercise_items: [],
        total_calories_burned: 0,
        notes: '',
      });
    }
  };

  const navigateDate = (direction: -1 | 1) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + direction);
    setSelectedDate(format(d, 'yyyy-MM-dd'));
  };

  const setNumericField = (field: keyof HealthEntryInput, value: string) => {
    setForm(prev => ({ ...prev, [field]: value === '' ? null : Number(value) }));
  };

  const addMealItem = () => {
    if (!newMealName.trim() || !newMealCal) return;
    const item: MealItem = { name: newMealName.trim(), calories: Number(newMealCal) };
    const updated = [...form.meal_items, item];
    setForm(prev => ({ ...prev, meal_items: updated, total_calories: updated.reduce((s, i) => s + i.calories, 0) }));
    setNewMealName('');
    setNewMealCal('');
  };

  const removeMealItem = (index: number) => {
    const updated = form.meal_items.filter((_, i) => i !== index);
    setForm(prev => ({ ...prev, meal_items: updated, total_calories: updated.reduce((s, i) => s + i.calories, 0) }));
  };

  const addExerciseItem = () => {
    if (!newExName.trim() || !newExCal) return;
    const item: ExerciseItem = { name: newExName.trim(), calories_burned: Number(newExCal) };
    const updated = [...form.exercise_items, item];
    setForm(prev => ({ ...prev, exercise_items: updated, total_calories_burned: updated.reduce((s, i) => s + i.calories_burned, 0) }));
    setNewExName('');
    setNewExCal('');
  };

  const removeExerciseItem = (index: number) => {
    const updated = form.exercise_items.filter((_, i) => i !== index);
    setForm(prev => ({ ...prev, exercise_items: updated, total_calories_burned: updated.reduce((s, i) => s + i.calories_burned, 0) }));
  };

  return (
    <div className="space-y-6">
      {/* Date Navigation */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 transition-colors">
        <button onClick={() => navigateDate(-1)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
          <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-400" />
        </button>
        <div className="text-center">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={format(new Date(), 'yyyy-MM-dd')}
            className="text-lg font-semibold text-slate-900 dark:text-white bg-transparent border-none focus:outline-none text-center cursor-pointer"
          />
          <div className="flex items-center justify-center gap-2">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {selectedDate === format(new Date(), 'yyyy-MM-dd') ? 'Today' : format(new Date(selectedDate + 'T12:00:00'), 'EEEE')}
            </p>
            {saveStatus === 'saving' && (
              <span className="flex items-center gap-1 text-xs text-slate-400">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="w-3 h-3" /> Saved
              </span>
            )}
          </div>
        </div>
        <button
          onClick={() => navigateDate(1)}
          disabled={selectedDate >= format(new Date(), 'yyyy-MM-dd')}
          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-30"
        >
          <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-400" />
        </button>
      </div>

      {/* Sleep Section */}
      <Section title="Sleep & Recovery" icon={<Moon className="w-5 h-5" />} color="blue">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> Fell Asleep</span>
              </label>
              <input type="time" value={form.sleep_time || ''} onChange={(e) => setForm(prev => ({ ...prev, sleep_time: e.target.value || null }))} className={`${inputClasses} ${focusBlue}`} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> Woke Up</span>
              </label>
              <input type="time" value={form.wake_time || ''} onChange={(e) => setForm(prev => ({ ...prev, wake_time: e.target.value || null }))} className={`${inputClasses} ${focusBlue}`} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Time Asleep</label>
              <div className="px-3 py-2 bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900 rounded-lg text-blue-700 dark:text-blue-400 font-semibold">
                {formatDuration(form.sleep_duration_minutes)}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Sleep Score (0-100)</label>
              <input type="number" min="0" max="100" value={form.sleep_score ?? ''} onChange={(e) => setNumericField('sleep_score', e.target.value)} className={`${inputClasses} ${focusBlue}`} placeholder="e.g. 85" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span className="flex items-center gap-1"><Heart className="w-4 h-4" /> HRV (ms)</span>
              </label>
              <input type="number" min="0" value={form.heart_rate_variability ?? ''} onChange={(e) => setNumericField('heart_rate_variability', e.target.value)} className={`${inputClasses} ${focusBlue}`} placeholder="e.g. 45" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Sleep Notes</label>
            <textarea value={form.sleep_notes} onChange={(e) => setForm(prev => ({ ...prev, sleep_notes: e.target.value }))} rows={2} className={`${inputClasses} ${focusBlue} resize-none`} placeholder="Woke up at 3am, felt rested..." />
          </div>
        </div>
      </Section>

      {/* Nutrition */}
      <Section title="Nutrition" icon={<Utensils className="w-5 h-5" />} color="emerald">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Meal Items</label>
            {form.meal_items.length > 0 && (
              <div className="space-y-2 mb-3">
                {form.meal_items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-2">
                    <span className="flex-1 text-sm text-slate-700 dark:text-slate-300">{item.name}</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{item.calories} cal</span>
                    <button type="button" onClick={() => removeMealItem(idx)} className="p-1 text-slate-400 hover:text-red-500 transition-colors"><X className="w-4 h-4" /></button>
                  </div>
                ))}
                <div className="flex justify-end pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">Total: {form.meal_items.reduce((s, i) => s + i.calories, 0)} cal</span>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <input type="text" value={newMealName} onChange={(e) => setNewMealName(e.target.value)} placeholder="Food item (e.g. Oatmeal)" className={`flex-1 ${inputClasses} ${focusEmerald} text-sm`} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMealItem(); } }} />
              <input type="number" value={newMealCal} onChange={(e) => setNewMealCal(e.target.value)} placeholder="Cal" min="0" className={`w-24 ${inputClasses} ${focusEmerald} text-sm`} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMealItem(); } }} />
              <button type="button" onClick={addMealItem} disabled={!newMealName.trim() || !newMealCal} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-lg transition-colors"><Plus className="w-4 h-4" /></button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Meal Notes (Markdown)</label>
            <textarea value={form.meals} onChange={(e) => setForm(prev => ({ ...prev, meals: e.target.value }))} rows={3} className={`${inputClasses} ${focusEmerald} resize-none font-mono text-sm`} placeholder="Additional notes about meals, supplements, etc." />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
              <span className="flex items-center gap-1"><Droplets className="w-4 h-4" /> Water Intake (L)</span>
            </label>
            <input type="number" min="0" step="0.1" value={form.water_intake ?? ''} onChange={(e) => setNumericField('water_intake', e.target.value)} className={`${inputClasses} ${focusEmerald}`} placeholder="e.g. 2.5" />
          </div>
        </div>
      </Section>

      {/* Mood & Mental */}
      <Section title="Mood & Mental" icon={<Brain className="w-5 h-5" />} color="amber">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ScaleInput label="Mood" value={form.mood} onChange={(v) => setForm(prev => ({ ...prev, mood: v }))} color="amber" />
          <ScaleInput label="Mental Mood" value={form.mental_mood} onChange={(v) => setForm(prev => ({ ...prev, mental_mood: v }))} color="amber" />
          <ScaleInput label="Stress Level" value={form.stress_level} onChange={(v) => setForm(prev => ({ ...prev, stress_level: v }))} color="red" />
        </div>
      </Section>

      {/* Physical */}
      <Section title="Physical" icon={<Dumbbell className="w-5 h-5" />} color="rose">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Exercises</label>
            {form.exercise_items.length > 0 && (
              <div className="space-y-2 mb-3">
                {form.exercise_items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-2">
                    <span className="flex-1 text-sm text-slate-700 dark:text-slate-300">{item.name}</span>
                    <span className="text-sm font-semibold text-orange-600 dark:text-orange-400">{item.calories_burned} cal burned</span>
                    <button type="button" onClick={() => removeExerciseItem(idx)} className="p-1 text-slate-400 hover:text-red-500 transition-colors"><X className="w-4 h-4" /></button>
                  </div>
                ))}
                <div className="flex justify-end pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-sm font-bold text-orange-700 dark:text-orange-400">Total burned: {form.exercise_items.reduce((s, i) => s + i.calories_burned, 0)} cal</span>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <input type="text" value={newExName} onChange={(e) => setNewExName(e.target.value)} placeholder="Exercise (e.g. Running 30min)" className={`flex-1 ${inputClasses} ${focusRose} text-sm`} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExerciseItem(); } }} />
              <input type="number" value={newExCal} onChange={(e) => setNewExCal(e.target.value)} placeholder="Cal" min="0" className={`w-24 ${inputClasses} ${focusRose} text-sm`} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExerciseItem(); } }} />
              <button type="button" onClick={addExerciseItem} disabled={!newExName.trim() || !newExCal} className="px-3 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-lg transition-colors"><Plus className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span className="flex items-center gap-1"><Bone className="w-4 h-4" /> Bone Density (T-score)</span>
              </label>
              <input type="number" step="0.1" value={form.bone_density ?? ''} onChange={(e) => setNumericField('bone_density', e.target.value)} className={`${inputClasses} ${focusRose}`} placeholder="e.g. -0.5" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span className="flex items-center gap-1"><Zap className="w-4 h-4" /> Energy Level</span>
              </label>
              <ScaleInput label="" value={form.energy_level} onChange={(v) => setForm(prev => ({ ...prev, energy_level: v }))} color="rose" hideLabel />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span className="flex items-center gap-1"><Dumbbell className="w-4 h-4" /> Total Exercise (min)</span>
              </label>
              <input type="number" min="0" value={form.exercise_minutes ?? ''} onChange={(e) => setNumericField('exercise_minutes', e.target.value)} className={`${inputClasses} ${focusRose}`} placeholder="e.g. 30" />
            </div>
          </div>
        </div>
      </Section>

      {/* Notes */}
      <Section title="Notes" icon={<FileText className="w-5 h-5" />} color="slate">
        <textarea value={form.notes} onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))} rows={4} className={`${inputClasses} ${focusSlate} resize-none font-mono text-sm`} placeholder="Any additional notes for today... (supports Markdown)" />
      </Section>
    </div>
  );
}
