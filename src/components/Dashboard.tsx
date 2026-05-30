import { useState, useEffect } from 'react';
import { subDays, format } from 'date-fns';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area
} from 'recharts';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import type { HealthEntry, TimeRange } from '../lib/types';
import { TrendingUp, TrendingDown, Minus, Calendar } from 'lucide-react';

function SummaryCards({ entries }: { entries: HealthEntry[] }) {
  const avg = (field: keyof HealthEntry) => {
    const values = entries.map(e => e[field] as number | null).filter((v): v is number => v !== null);
    if (values.length === 0) return null;
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  };

  const trend = (field: keyof HealthEntry) => {
    const values = entries.map(e => e[field] as number | null).filter((v): v is number => v !== null);
    if (values.length < 2) return 0;
    const half = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, half).reduce((a, b) => a + b, 0) / half;
    const secondHalf = values.slice(half).reduce((a, b) => a + b, 0) / (values.length - half);
    return secondHalf - firstHalf;
  };

  const cards = [
    { label: 'Avg Sleep', value: avg('sleep_score'), unit: '', field: 'sleep_score' as keyof HealthEntry },
    { label: 'Avg Hours', value: avg('sleep_duration_minutes') ? Math.round(avg('sleep_duration_minutes')! / 6) / 10 : null, unit: 'h', field: 'sleep_duration_minutes' as keyof HealthEntry },
    { label: 'Avg HRV', value: avg('heart_rate_variability'), unit: 'ms', field: 'heart_rate_variability' as keyof HealthEntry },
    { label: 'Avg Cal', value: avg('total_calories'), unit: '', field: 'total_calories' as keyof HealthEntry },
    { label: 'Avg Mood', value: avg('mood'), unit: '/10', field: 'mood' as keyof HealthEntry },
    { label: 'Entries', value: entries.length, unit: '', field: null },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {cards.map(card => {
        const t = card.field ? trend(card.field) : 0;
        return (
          <div key={card.label} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 transition-colors">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">{card.label}</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {card.value !== null ? card.value : '--'}
              <span className="text-sm font-normal text-slate-400 dark:text-slate-500">{card.unit}</span>
            </p>
            {card.field && (
              <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${
                t > 0 ? 'text-emerald-600 dark:text-emerald-400' : t < 0 ? 'text-red-500 dark:text-red-400' : 'text-slate-400 dark:text-slate-500'
              }`}>
                {t > 0 ? <TrendingUp className="w-3 h-3" /> : t < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {Math.abs(Math.round(t * 10) / 10)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ChartCard({ title, color, dataKey, data, unit, isArea, isDark }: {
  title: string;
  color: string;
  dataKey: string;
  data: Record<string, unknown>[];
  unit: string;
  isArea?: boolean;
  isDark?: boolean;
}) {
  const filteredData = data.filter(d => d[dataKey] !== null && d[dataKey] !== undefined);
  const gridColor = isDark ? '#334155' : '#e2e8f0';
  const axisColor = isDark ? '#64748b' : '#94a3b8';
  const tooltipBg = isDark ? '#1e293b' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';

  if (filteredData.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 transition-colors">
        <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">{title}</h4>
        <p className="text-slate-400 dark:text-slate-500 text-sm text-center py-8">No data available</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 transition-colors">
      <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">{title}</h4>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          {isArea ? (
            <AreaChart data={filteredData}>
              <defs>
                <linearGradient id={`gradient-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke={axisColor} />
              <YAxis tick={{ fontSize: 11 }} stroke={axisColor} />
              <Tooltip
                contentStyle={{ borderRadius: '8px', border: `1px solid ${tooltipBorder}`, fontSize: '12px', backgroundColor: tooltipBg, color: isDark ? '#e2e8f0' : '#1e293b' }}
                formatter={(value) => [`${value}${unit}`, title]}
              />
              <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#gradient-${dataKey})`} dot={false} activeDot={{ r: 4, fill: color }} />
            </AreaChart>
          ) : (
            <LineChart data={filteredData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke={axisColor} />
              <YAxis tick={{ fontSize: 11 }} stroke={axisColor} />
              <Tooltip
                contentStyle={{ borderRadius: '8px', border: `1px solid ${tooltipBorder}`, fontSize: '12px', backgroundColor: tooltipBg, color: isDark ? '#e2e8f0' : '#1e293b' }}
                formatter={(value) => [`${value}${unit}`, title]}
              />
              <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4, fill: color }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user, theme } = useAuth();
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [timeRange, setTimeRange] = useState<TimeRange>(30);
  const [loading, setLoading] = useState(true);
  const isDark = theme === 'dark';

  useEffect(() => {
    if (user) fetchEntries();
  }, [user, timeRange]);

  const fetchEntries = async () => {
    setLoading(true);
    const startDate = format(subDays(new Date(), timeRange), 'yyyy-MM-dd');

    const { data } = await supabase
      .from('health_entries')
      .select('*')
      .eq('user_id', user!.id)
      .gte('entry_date', startDate)
      .order('entry_date', { ascending: true });

    setEntries(data || []);
    setLoading(false);
  };

  const chartData = entries.map(e => ({
    date: format(new Date(e.entry_date + 'T12:00:00'), 'MMM d'),
    sleep: e.sleep_score,
    sleepHours: e.sleep_duration_minutes ? Math.round(e.sleep_duration_minutes / 6) / 10 : null,
    calories: e.total_calories || null,
    caloriesBurned: e.total_calories_burned || null,
    mood: e.mood ? e.mood * 10 : null,
    mentalMood: e.mental_mood ? e.mental_mood * 10 : null,
    stress: e.stress_level ? e.stress_level * 10 : null,
    hrv: e.heart_rate_variability,
    energy: e.energy_level ? e.energy_level * 10 : null,
    water: e.water_intake,
    exercise: e.exercise_minutes,
  }));

  const ranges: TimeRange[] = [7, 14, 30, 90];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 transition-colors">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <Calendar className="w-5 h-5" />
          <span className="font-medium">Time Range</span>
        </div>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
          {ranges.map(r => (
            <button
              key={r}
              onClick={() => setTimeRange(r)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                timeRange === r
                  ? 'bg-white dark:bg-slate-700 shadow-sm text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center transition-colors">
          <p className="text-slate-500 dark:text-slate-400 text-lg">No entries found for the last {timeRange} days.</p>
          <p className="text-slate-400 dark:text-slate-500 text-sm mt-2">Start logging your daily health to see trends here.</p>
        </div>
      ) : (
        <>
          <SummaryCards entries={entries} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title="Sleep Score" color="#3b82f6" dataKey="sleep" data={chartData} unit="%" isDark={isDark} />
            <ChartCard title="Sleep Duration" color="#1e40af" dataKey="sleepHours" data={chartData} unit=" hrs" isArea isDark={isDark} />
            <ChartCard title="Heart Rate Variability" color="#ec4899" dataKey="hrv" data={chartData} unit=" ms" isDark={isDark} />
            <ChartCard title="Caloric Intake" color="#16a34a" dataKey="calories" data={chartData} unit=" cal" isArea isDark={isDark} />
            <ChartCard title="Calories Burned" color="#ea580c" dataKey="caloriesBurned" data={chartData} unit=" cal" isArea isDark={isDark} />
            <ChartCard title="Mood" color="#f59e0b" dataKey="mood" data={chartData} unit="%" isArea isDark={isDark} />
            <ChartCard title="Mental Mood" color="#0d9488" dataKey="mentalMood" data={chartData} unit="%" isArea isDark={isDark} />
            <ChartCard title="Stress Level" color="#ef4444" dataKey="stress" data={chartData} unit="%" isDark={isDark} />
            <ChartCard title="Energy Level" color="#10b981" dataKey="energy" data={chartData} unit="%" isArea isDark={isDark} />
            <ChartCard title="Water Intake" color="#06b6d4" dataKey="water" data={chartData} unit=" L" isDark={isDark} />
            <ChartCard title="Exercise" color="#f97316" dataKey="exercise" data={chartData} unit=" min" isDark={isDark} />
          </div>
        </>
      )}
    </div>
  );
}
