// src/context/AuthContext.jsx
// MIGRATED: Uses Supabase Auth instead of Flask JWT

import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase.js';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadUserProfile(session.user);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        await loadUserProfile(session.user);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      } else if (event === 'TOKEN_REFRESHED' && session?.user) {
        // Session refreshed silently — keep user set
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function loadUserProfile(authUser) {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      setUser({
        id: authUser.id,
        email: authUser.email,
        username: profile?.username || authUser.email?.split('@')[0] || 'User',
        full_name: profile?.full_name || profile?.username || authUser.email?.split('@')[0] || 'User',
        created_at: authUser.created_at,
      });
    } catch {
      // Profile not yet created (trigger may not have run) — use auth user data
      setUser({
        id: authUser.id,
        email: authUser.email,
        username: authUser.email?.split('@')[0] || 'User',
        full_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User',
        created_at: authUser.created_at,
      });
    } finally {
      setLoading(false);
    }
  }

  const login = async (identifier, password) => {
    try {
      // identifier can be email or username — Supabase Auth requires email
      let email = identifier;

      // If identifier doesn't look like an email, look up email from profiles
      if (!identifier.includes('@')) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('email')
          .eq('username', identifier)
          .single();

        if (!profile?.email) {
          toast.error('Username not found. Please use your email address.');
          return false;
        }
        email = profile.email;
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        toast.error(error.message || 'Login failed. Please check your credentials.');
        return false;
      }

      toast.success(`Welcome back!`);
      return true;
    } catch (err) {
      toast.error('Login failed. Please try again.');
      return false;
    }
  };

  const register = async (username, email, password, full_name) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username, full_name: full_name || username },
        },
      });

      if (error) {
        toast.error(error.message || 'Registration failed.');
        return false;
      }

      if (data.user && !data.session) {
        // Email confirmation required
        toast.success('Account created! Please check your email to confirm your account.');
        return 'confirm';
      }

      toast.success('Account created successfully!');
      return true;
    } catch (err) {
      toast.error('Registration failed. Please try again.');
      return false;
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    toast.success('Logged out successfully');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
