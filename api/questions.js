import { supabaseFetch } from '../lib/supabase.js';
import { getAuthFromRequest } from '../lib/telegram.js';

export default async function handler(req, res) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return res.status(401).json({ error: 'Please open this app inside Telegram.' });
  }

  try {
    // Look up the caller's tree
    const trees = await supabaseFetch(
      `trees?owner_telegram_id=eq.${auth.user.id}&select=id&limit=1`
    );
    const tree = trees?.[0];
    if (!tree) {
      return res.status(404).json({ error: 'Tree not found' });
    }

    if (req.method === 'POST') {
      const { prompt, options, correct_index, is_custom } = req.body || {};

      const cleanPrompt = String(prompt || '').trim().slice(0, 180);
      if (!cleanPrompt) {
        return res.status(400).json({ error: 'Question text is required.' });
      }

      if (!Array.isArray(options)) {
        return res.status(400).json({ error: 'Options must be a list.' });
      }
      const cleanOptions = options
        .map((o) => String(o || '').trim().slice(0, 80))
        .filter(Boolean);

      if (cleanOptions.length < 2 || cleanOptions.length > 4) {
        return res.status(400).json({ error: 'Provide between 2 and 4 options.' });
      }

      const idx = Number(correct_index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cleanOptions.length) {
        return res.status(400).json({ error: 'Pick a valid correct option.' });
      }

      // Limit questions per tree to keep quizzes fun and crisp (max 20)
      const existing = await supabaseFetch(
        `questions?tree_id=eq.${tree.id}&select=id`
      );
      if ((existing || []).length >= 20) {
        return res.status(400).json({ error: 'Maximum of 20 questions per tree.' });
      }

      const created = await supabaseFetch('questions', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          tree_id: tree.id,
          prompt: cleanPrompt,
          options: cleanOptions,
          correct_index: idx,
          is_custom: Boolean(is_custom),
          sort_order: (existing || []).length,
        }),
      });

      return res.status(201).json({ question: created?.[0] });
    }

    if (req.method === 'DELETE') {
      const questionId = (req.query.id || '').toString().trim();
      if (!questionId) {
        return res.status(400).json({ error: 'Question id is required.' });
      }

      await supabaseFetch(
        `questions?id=eq.${encodeURIComponent(questionId)}&tree_id=eq.${tree.id}`,
        { method: 'DELETE' }
      );
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/questions error:', err);
    return res.status(500).json({ error: 'Failed to update questions' });
  }
}
