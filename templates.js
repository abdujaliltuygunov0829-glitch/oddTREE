import { supabaseFetch } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const templates = await supabaseFetch(
      'question_templates?select=id,category,prompt,options&order=category.asc,id.asc'
    );
    return res.status(200).json({ templates: templates || [] });
  } catch (err) {
    console.error('GET /api/templates error:', err);
    return res.status(500).json({ error: 'Failed to load templates' });
  }
}
