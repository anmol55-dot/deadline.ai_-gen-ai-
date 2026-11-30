// src/services/aiService.js
// AI features — powered by Supabase Edge Function (gemini-chat) with Gemini 3.8 Flash

import supabase from '../lib/supabase.js';

/**
 * Invoke the deployed gemini-chat Edge Function with a custom prompt.
 * Automatically forwards the active user session JWT to satisfy withSupabase({ auth: "user" }).
 */
export async function callGemini(prompt) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.access_token || !session?.user) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const { data, error } = await supabase.functions.invoke('gemini-chat', {
    body: { prompt: prompt.trim() },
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

  return data?.reply || '';
}

/**
 * Helper to invoke arbitrary Supabase Edge Functions with an active authenticated session.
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

  if (data && typeof data === 'object' && 'data' in data && 'success' in data) {
    return data.data;
  }
  return data;
}

/**
 * Send a message to the AI assistant using the deployed gemini-chat Edge Function.
 *
 * @param {string} message - Current student message/prompt
 * @param {Array<{role: string, content: string}>} history - Previous conversation messages
 * @returns {Promise<{reply: string}>}
 */
export async function sendChatMessage(message, history = []) {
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

  // Persist student message to chat_messages database table
  try {
    await supabase.from('chat_messages').insert({
      user_id: session.user.id,
      role: 'user',
      content: trimmedMessage,
    });
  } catch (err) {
    console.warn('Could not persist user message:', err);
  }

  // Invoke the deployed gemini-chat Edge Function
  const reply = await callGemini(prompt);

  // Persist assistant reply to chat_messages database table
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
 * Uses deployed gemini-chat Edge Function with JSON parsing and fallback.
 * Returns: { title, description, subject, deadline, estimated_duration, priority }
 */
export async function extractTaskFromText(text, timezone = 'Asia/Kolkata') {
  const trimmed = text?.trim();
  if (!trimmed) throw new Error('Please enter a natural language task description.');

  // 1. Try dedicated edge function first if deployed
  try {
    const res = await callEdgeFunction('ai-task-extraction', { text: trimmed, timezone });
    if (res && res.title) return res;
  } catch (edgeErr) {
    console.warn('ai-task-extraction edge function unavailable, using gemini-chat fallback:', edgeErr?.message);
  }

  // 2. Resilient fallback using deployed gemini-chat
  const now = new Date();
  const refDate = now.toISOString().split('T')[0];
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });

  const prompt = `You are a smart task extraction AI for a student productivity app.
Today's date: ${refDate} (${weekday}), timezone: ${timezone}

Extract structured task details from the following natural language description.
Resolve relative dates (e.g. "tomorrow", "next Monday", "in 3 days", "30 November") using the reference date above.

If no deadline is mentioned, set "deadline" to null — do NOT invent one.
If no duration is specified, estimate based on task complexity (in minutes as an integer).
Priority must be one of: Critical, High, Medium, Low.

Return ONLY a raw valid JSON object without markdown code blocks, backticks, or extra text:
{
  "title": "Short task title (max 100 chars)",
  "description": "Detailed description",
  "subject": "Academic subject or domain",
  "deadline": "YYYY-MM-DD",
  "estimated_duration": 60,
  "priority": "High"
}

User input: "${trimmed}"`;

  const reply = await callGemini(prompt);
  const cleaned = reply.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('AI could not parse structured task details. Please try rephrasing.');
  }

  let extracted;
  try {
    extracted = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('AI returned an invalid JSON response. Please try again.');
  }

  return {
    title: extracted.title || trimmed.slice(0, 80),
    description: extracted.description || '',
    subject: extracted.subject || 'General',
    deadline: extracted.deadline || null,
    estimated_duration: Number(extracted.estimated_duration) || 60,
    priority: ['Critical', 'High', 'Medium', 'Low'].includes(extracted.priority) ? extracted.priority : 'Medium',
  };
}

/**
 * Generate an AI study plan based on user preferences.
 * Uses deployed gemini-chat Edge Function and saves plan directly to Supabase.
 * Returns the saved study plan with sessions.
 */
export async function generateStudyPlan({ available_hours, preferred_time, target_days, exam_dates }) {
  // 1. Try dedicated edge function first if deployed
  try {
    const res = await callEdgeFunction('ai-study-planner', {
      available_hours,
      preferred_time,
      target_days,
      exam_dates,
    });
    if (res && res.id) return res;
  } catch (edgeErr) {
    console.warn('ai-study-planner edge function unavailable, using gemini-chat fallback:', edgeErr?.message);
  }

  // 2. Resilient fallback using deployed gemini-chat + authenticated Supabase client
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated. Please sign in again.');

  const availableHours = Math.max(0.5, Math.min(16, Number(available_hours ?? 3)));
  const prefTime = preferred_time ?? 'Evening';
  const targetDays = target_days ?? 'Next 7 Days';
  const exams = exam_dates ?? '';

  // Fetch pending tasks and assignments for this user
  const [tasksRes, assignmentsRes] = await Promise.all([
    supabase
      .from('tasks')
      .select('title,subject,deadline,priority,estimated_duration,status')
      .eq('user_id', user.id)
      .neq('status', 'Completed'),
    supabase
      .from('assignments')
      .select('title,subject,submission_deadline,priority,difficulty,status,completion_percentage')
      .eq('user_id', user.id)
      .neq('status', 'Completed'),
  ]);

  const tasks = tasksRes.data ?? [];
  const assignments = assignmentsRes.data ?? [];

  const now = new Date();
  const refDate = now.toISOString().split('T')[0];

  const taskList = tasks
    .map(
      (t) =>
        `- Task: "${t.title}" | Subject: ${t.subject || 'General'} | Priority: ${t.priority} | Deadline: ${t.deadline ? t.deadline.split('T')[0] : 'None'}`
    )
    .join('\n');

  const assignmentList = assignments
    .map(
      (a) =>
        `- Assignment: "${a.title}" | Subject: ${a.subject} | Priority: ${a.priority} | Difficulty: ${a.difficulty} | Deadline: ${a.submission_deadline ? a.submission_deadline.split('T')[0] : 'None'}`
    )
    .join('\n');

  const prompt = `You are an AI study planner for a student productivity app.
Today: ${refDate}
Plan period: ${targetDays}
Available study hours per day: ${availableHours}
Preferred study time: ${prefTime}
${exams ? `Exam dates: ${exams}` : ''}

Student's pending tasks:
${taskList || 'None'}

Student's pending assignments:
${assignmentList || 'None'}

Generate a structured weekly study schedule. Return ONLY raw valid JSON without markdown code blocks, backticks, or extra text:
{
  "plan_title": "AI Study Schedule",
  "summary": "Brief strategy overview",
  "daily_sessions": [
    {
      "day_of_week": "Monday",
      "date_str": "${refDate}",
      "start_time": "06:00 PM",
      "end_time": "08:00 PM",
      "subject": "Subject Name",
      "topic_or_activity": "Detailed study topic"
    }
  ]
}

Rules:
- Each session should be ${availableHours} hours or less.
- Prioritize subjects with nearest deadlines and highest difficulty.
- Do not schedule more than ${availableHours} hours total per day.
- Keep start/end times in "HH:MM AM/PM" format.
- Include date_str for each session starting from ${refDate}.`;

  const reply = await callGemini(prompt);
  const cleaned = reply.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('AI returned invalid format for study plan.');
  }

  let planData;
  try {
    planData = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('AI returned invalid JSON. Please try again.');
  }

  if (!Array.isArray(planData.daily_sessions) || !planData.daily_sessions.length) {
    throw new Error('AI did not return valid study sessions.');
  }

  // Insert into study_plans table
  const { data: plan, error: planError } = await supabase
    .from('study_plans')
    .insert({
      user_id: user.id,
      title: planData.plan_title ?? 'AI Study Schedule',
      target_date_range: targetDays,
      study_hours_per_day: availableHours,
      preferred_time: prefTime,
      raw_ai_response: cleaned,
      is_active: true,
    })
    .select()
    .single();

  if (planError || !plan) {
    throw new Error('Failed to save study plan to database.');
  }

  // Insert into study_sessions table
  const sessions = planData.daily_sessions.map((s) => ({
    study_plan_id: plan.id,
    user_id: user.id,
    day_of_week: s.day_of_week,
    date_str: s.date_str ?? null,
    start_time: s.start_time,
    end_time: s.end_time,
    subject: s.subject,
    topic_or_activity: s.topic_or_activity ?? '',
    is_completed: false,
  }));

  const { error: sessionsError } = await supabase.from('study_sessions').insert(sessions);
  if (sessionsError) {
    console.error('Failed to insert study sessions:', sessionsError);
  }

  const { data: fullPlan } = await supabase
    .from('study_plans')
    .select('*, sessions:study_sessions(*)')
    .eq('id', plan.id)
    .single();

  return fullPlan;
}

/**
 * Break an assignment into actionable subtasks.
 * Returns: { assignment_id, title, subtasks: string[] }
 */
export async function breakdownAssignment(assignmentId) {
  // 1. Try dedicated edge function first if deployed
  try {
    const res = await callEdgeFunction('ai-assignment-breakdown', { assignment_id: assignmentId });
    if (res && res.subtasks) return res;
  } catch (edgeErr) {
    console.warn('ai-assignment-breakdown edge function unavailable, using gemini-chat fallback:', edgeErr?.message);
  }

  // 2. Resilient fallback using deployed gemini-chat
  const { data: assignment, error: fetchErr } = await supabase
    .from('assignments')
    .select('*')
    .eq('id', assignmentId)
    .single();

  if (fetchErr || !assignment) throw new Error('Assignment not found');

  const prompt = `You are an academic productivity assistant. Break down the following student assignment into 3-6 actionable subtasks.
Assignment: "${assignment.title}"
Subject: ${assignment.subject || 'General'}
Description: ${assignment.description || 'None'}
Difficulty: ${assignment.difficulty || 'Medium'}

Return ONLY a raw valid JSON object without markdown code blocks, backticks, or extra text:
{
  "assignment_id": "${assignmentId}",
  "title": "${assignment.title}",
  "subtasks": [
    "Subtask 1 action item",
    "Subtask 2 action item",
    "Subtask 3 action item"
  ]
}`;

  const reply = await callGemini(prompt);
  const cleaned = reply.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('AI could not generate subtasks.');

  return JSON.parse(jsonMatch[0]);
}
