// src/services/aiService.js
// AI features — calls Supabase Edge Functions (Gemini server-side, never browser-side)

import supabase from '../lib/supabase.js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

async function callEdgeFunction(functionName, body) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Not authenticated');

  const res = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(body),
  });

  const json = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Edge Function error');
  }
  return json.data;
}

/**
 * Extract structured task details from natural language.
 * Returns: { title, description, subject, deadline, estimated_duration, priority }
 */
export async function extractTaskFromText(text, timezone = 'Asia/Kolkata') {
  return callEdgeFunction('ai-task-extraction', { text, timezone });
}

/**
 * Send a message to the AI assistant (Aura).
 * Returns: { reply }
 */
export async function sendChatMessage(message, history = []) {
  return callEdgeFunction('ai-assistant', { message, history });
}

/**
 * Generate an AI study plan based on user preferences.
 * Returns the saved study plan with sessions.
 */
export async function generateStudyPlan({ available_hours, preferred_time, target_days, exam_dates }) {
  return callEdgeFunction('ai-study-planner', { available_hours, preferred_time, target_days, exam_dates });
}

/**
 * Break an assignment into actionable subtasks.
 * Returns: { assignment_id, title, subtasks: string[] }
 */
export async function breakdownAssignment(assignmentId) {
  return callEdgeFunction('ai-assignment-breakdown', { assignment_id: assignmentId });
}
