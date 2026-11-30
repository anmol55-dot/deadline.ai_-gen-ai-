// src/services/aiService.js
// AI features — calls Supabase Edge Functions (Gemini server-side, never browser-side)

import supabase from '../lib/supabase.js';

/**
 * Generic helper to invoke Supabase Edge Functions with an active authenticated session.
 * Explicitly passes Authorization: Bearer <session.access_token> to guarantee user-level auth
 * compatible with withSupabase({ auth: "user" }).
 */
async function callEdgeFunction(functionName, body) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.access_token || !session?.user) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const { data, error } = await supabase.functions.invoke(functionName, {
    body,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (error) {
    let errorMsg = error.message || 'Edge Function error';
    if (error.context && typeof error.context.json === 'function') {
      try {
        const errJson = await error.context.json();
        if (errJson?.error) errorMsg = errJson.error;
      } catch (_) {}
    }
    throw new Error(errorMsg);
  }

  // Support envelope formats or direct data
  if (data && typeof data === 'object' && 'data' in data && 'success' in data) {
    return data.data;
  }
  return data;
}

/**
 * Send a message to the AI assistant using the deployed gemini-chat Edge Function.
 *
 * Edge Function: supabase/functions/gemini-chat/index.ts
 * Auth: withSupabase({ auth: "user" }) — User JWT passed via Authorization header
 * Request format: { prompt: string }
 * Response format: { reply: string }
 *
 * @param {string} message - Current student message/prompt
 * @param {Array<{role: string, content: string}>} history - Previous conversation messages
 * @returns {Promise<{reply: string}>}
 */
export async function sendChatMessage(message, history = []) {
  // 1. Verify active session and user
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.access_token || !session?.user) {
    throw new Error('Your session has expired. Please sign in again to use the AI Assistant.');
  }

  const trimmedMessage = message?.trim();
  if (!trimmedMessage) throw new Error('Message cannot be empty.');

  // Format prompt with context and previous conversation history
  let prompt = trimmedMessage;
  if (history && history.length > 0) {
    const formattedHistory = history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Student' : 'Aura'}: ${m.content}`)
      .join('\n');
    prompt = `You are Aura, an intelligent AI productivity assistant for DeadlineAI — a student task and assignment manager.
Help the student manage their deadlines, plan their studies, prioritize tasks, and stay productive.

Recent conversation:
${formattedHistory}

Student: ${trimmedMessage}
Aura:`;
  }

  // 2. Persist student message to chat_messages database table
  try {
    await supabase.from('chat_messages').insert({
      user_id: session.user.id,
      role: 'user',
      content: trimmedMessage,
    });
  } catch (err) {
    console.warn('Could not persist user message:', err);
  }

  // 3. Invoke the deployed gemini-chat Edge Function with explicit User Authorization JWT
  const { data, error } = await supabase.functions.invoke('gemini-chat', {
    body: { prompt },
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (error) {
    let errorMsg = error.message || 'Failed to communicate with Aura assistant';
    if (error.context && typeof error.context.json === 'function') {
      try {
        const errJson = await error.context.json();
        if (errJson?.error) errorMsg = errJson.error;
      } catch (_) {}
    }
    throw new Error(errorMsg);
  }

  const reply = data?.reply || 'No response received from Aura.';

  // 4. Persist assistant reply to chat_messages database table
  try {
    await supabase.from('chat_messages').insert({
      user_id: session.user.id,
      role: 'assistant',
      content: reply,
    });
  } catch (err) {
    console.warn('Could not persist assistant message:', err);
  }

  return { reply };
}

/**
 * Extract structured task details from natural language.
 * Returns: { title, description, subject, deadline, estimated_duration, priority }
 */
export async function extractTaskFromText(text, timezone = 'Asia/Kolkata') {
  return callEdgeFunction('ai-task-extraction', { text, timezone });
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
