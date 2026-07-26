import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

type Theme = 'light' | 'dark';

interface Profile {
  username: string;
  theme: Theme;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  theme: Theme;
  signUp: (username: string, password: string) => Promise<{ error: string | null }>;
  signIn: (username: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function applyThemeToDOM(theme: Theme) {
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem('aegle-theme') as Theme) || 'light');

  useEffect(() => {
    const savedTheme = (localStorage.getItem('aegle-theme') as Theme) || 'light';
    setThemeState(savedTheme);
    applyThemeToDOM(savedTheme);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id);
      } else {
        setProfile(null);
        const savedTheme = (localStorage.getItem('aegle-theme') as Theme) || 'light';
        setThemeState(savedTheme);
        applyThemeToDOM(savedTheme);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('username, theme')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setProfile({ username: data.username, theme: data.theme as Theme });
      setThemeState(data.theme as Theme);
      applyThemeToDOM(data.theme as Theme);
    }
    setLoading(false);
  };

  const toEmail = (username: string) => `${username.toLowerCase()}@vitals.local`;

  const signUp = async (username: string, password: string) => {
    const trimmed = username.trim();
    if (!trimmed || trimmed.length < 3) {
      return { error: 'Username must be at least 3 characters' };
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      return { error: 'Username can only contain letters, numbers, and underscores' };
    }

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', trimmed)
      .maybeSingle();

    if (existing) {
      return { error: 'Username is already taken' };
    }

    const { data, error } = await supabase.auth.signUp({
      email: toEmail(trimmed),
      password,
    });

    if (error) return { error: error.message };

    if (data.user) {
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        username: trimmed,
        theme: 'light',
      });
      if (profileError) return { error: profileError.message };
    }

    return { error: null };
  };

  const signIn = async (username: string, password: string) => {
    const trimmed = username.trim();
    const { error } = await supabase.auth.signInWithPassword({
      email: toEmail(trimmed),
      password,
    });
    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        return { error: 'Invalid username or password' };
      }
      return { error: error.message };
    }
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const setTheme = async (newTheme: Theme) => {
    setThemeState(newTheme);
    applyThemeToDOM(newTheme);
    localStorage.setItem('aegle-theme', newTheme);
    if (user) {
      await supabase.from('profiles').update({ theme: newTheme, updated_at: new Date().toISOString() }).eq('id', user.id);
      setProfile(prev => prev ? { ...prev, theme: newTheme } : prev);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, theme, signUp, signIn, signOut, setTheme }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
