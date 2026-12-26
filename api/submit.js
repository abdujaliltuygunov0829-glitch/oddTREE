import { supabaseFetch } from '../lib/supabase.js';
import { getAuthFromRequest, pickOrnamentTier } from '../lib/telegram.js';

const TOTAL_BRANCH_SLOTS = 20;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = getAuthFromRequest(req);
  if (!auth) {
    return res.status(401).json({ error: 'Please open this app inside Telegram.' });
  }

  try {
    const { share_code, answers, message } = req.body || {};
    if (!share_code || !Array.isArray(answers)) {
      return res.status(400).json({ error: 'Missing share_code or answers.' });
    }

    const trees = await supabaseFetch(
      `trees?share_code=eq.${encodeURIComponent(String(share_code))}&select=*&limit=1`
    );
    const tree = trees?.[0];
    if (!tree) {
      return res.status(404).json({ error: 'Tree not found.' });
    }

    const questions = await supabaseFetch(
      `questions?tree_id=eq.${tree.id}&select=id,correct_index`
    );
    if (!questions || questions.length === 0) {
      return res.status(400).json({ error: 'This tree has no questions yet.' });
    }

    // Server-side grading so nobody can cheat
    const answerMap = new Map(
      answers.map((a) => [String(a.question_id), Number(a.selected_index)])
    );
    let score = 0;
    for (const q of questions) {
      if (answerMap.get(String(q.id)) === Number(q.correct_index)) {
        score += 1;
      }
    }

    const total = questions.length;
    const tier = pickOrnamentTier(score, total);
    const cleanMessage = String(message || '').trim().slice(0, 100);
    const friendName =
      [auth.user.first_name, auth.user.last_name].filter(Boolean).join(' ') ||
      auth.user.username ||
      'Friend';

    // Check existing ornaments on this tree to assign a fresh branch slot
    const existingOrnaments = await supabaseFetch(
      `ornaments?tree_id=eq.${tree.id}&select=friend_telegram_id,branch_slot`
    );
    const already = (existingOrnaments || []).find(
      (o) => String(o.friend_telegram_id) === String(auth.user.id)
    );

    let branchSlot;
    if (already) {
      branchSlot = already.branch_slot;
    } else {
      const usedSlots = new Set((existingOrnaments || []).map((o) => o.branch_slot));
      branchSlot = 0;
      for (let i = 0; i < TOTAL_BRANCH_SLOTS; i++) {
        if (!usedSlots.has(i)) {
          branchSlot = i;
          break;
        }
      }
      if (usedSlots.size >= TOTAL_BRANCH_SLOTS) {
        branchSlot = (existingOrnaments.length) % TOTAL_BRANCH_SLOTS;
      }
    }

    const saved = await supabaseFetch(
      'ornaments?on_conflict=tree_id,friend_telegram_id',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          tree_id: tree.id,
          friend_telegram_id: auth.user.id,
          friend_name: friendName,
          score,
          total_questions: total,
          ornament_tier: tier,
          branch_slot: branchSlot,
          message: cleanMessage || null,
        }),
      }
    );

    return res.status(200).json({
      ornament: saved?.[0],
      score,
      total,
      percent: Math.round((score / total) * 100),
      tier,
    });
  } catch (err) {
    console.error('POST /api/submit error:', err);
    return res.status(500).json({ error: 'Failed to submit quiz' });
  }
}
