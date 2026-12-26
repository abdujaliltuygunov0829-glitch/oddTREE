const SUPABASE_URL = () => process.env.SUPABASE_URL?.replace(/\/+$/, '');
const SERVICE_KEY = () => process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function supabaseFetch(path, options = {}) {
  const url = `${SUPABASE_URL()}/rest/v1/${path}`;
  const key = SERVICE_KEY();
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars');
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const err = new Error(
      (data && (data.message || data.error)) || `Supabase error ${res.status}`
    );
    err.status = res.status;
    err.details = data;
    throw err;
  }

  return data;
}
