import { supabaseFetch } from '../lib/supabase.js';
import { getAuthFromRequest, makeShareCode } from '../lib/telegram.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = getAuthFromRequest(req);
  if (!auth) {
    return res.status(401).json({ error: 'Please open this app inside Telegram.' });
  }

  const requestedCode = (req.query.code || '').toString().trim();

  try {
    let tree = null;

    if (requestedCode) {
      const rows = await supabaseFetch(
        `trees?share_code=eq.${encodeURIComponent(requestedCode)}&select=*&limit=1`
      );
      tree = rows?.[0] || null;
      if (!tree) {
        return res.status(404).json({ error: 'Tree not found' });
      }
    } else {
      // Load or auto-create the authenticated user's own tree
      const existing = await supabaseFetch(
        `trees?owner_telegram_id=eq.${auth.user.id}&select=*&limit=1`
      );
      tree = existing?.[0] || null;

      if (!tree) {
        const displayName =
          [auth.user.first_name, auth.user.last_name].filter(Boolean).join(' ') ||
          auth.user.username ||
          'Friend';

        const created = await supabaseFetch('trees', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            owner_telegram_id: auth.user.id,
            owner_name: displayName,
            share_code: makeShareCode(),
            tree_theme: 'classic',
          }),
        });
        tree = created?.[0];
      }
    }

    const isOwner = String(tree.owner_telegram_id) === String(auth.user.id);

    // NEVER send correct_index to friends! Only the owner sees it.
    const questionColumns = isOwner
      ? 'id,tree_id,prompt,options,correct_index,is_custom,sort_order,created_at'
      : 'id,tree_id,prompt,options,is_custom,sort_order';

    const [questions, ornaments] = await Promise.all([
      supabaseFetch(
        `questions?tree_id=eq.${tree.id}&select=${questionColumns}&order=sort_order.asc,created_at.asc`
      ),
      supabaseFetch(
        `ornaments?tree_id=eq.${tree.id}&select=id,friend_telegram_id,friend_name,score,total_questions,ornament_tier,branch_slot,message,created_at&order=created_at.asc`
      ),
    ]);

    const myOrnament =
      (ornaments || []).find(
        (o) => String(o.friend_telegram_id) === String(auth.user.id)
      ) || null;

    return res.status(200).json({
      tree: {
        id: tree.id,
        owner_name: tree.owner_name,
        share_code: tree.share_code,
        tree_theme: tree.tree_theme,
      },
      isOwner,
      questions: questions || [],
      ornaments: ornaments || [],
      myOrnament,
      viewer: {
        id: auth.user.id,
        name: auth.user.first_name || 'Friend',
      },
    });
  } catch (err) {
    console.error('GET /api/tree error:', err);
    return res.status(500).json({ error: 'Failed to load tree' });
  }
}
