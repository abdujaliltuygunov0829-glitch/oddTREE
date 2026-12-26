import crypto from 'crypto';

/**
 * Verifies Telegram Mini App initData using HMAC-SHA256.
 * Returns { user, startParam } when valid, or null when missing/invalid.
 */
export function verifyTelegramInitData(initData) {
  const botToken = process.env.BOT_TOKEN;
  if (!initData || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  params.delete('hash');
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const expectedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHash, 'hex');
  const hashBuf = Buffer.from(hash, 'hex');
  if (
    expectedBuf.length !== hashBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, hashBuf)
  ) {
    return null;
  }

  // Optional freshness check (allow up to 7 days for reopened Mini Apps)
  const authDate = Number(params.get('auth_date') || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || nowSec - authDate > 7 * 86400) {
    return null;
  }

  let user = null;
  const userRaw = params.get('user');
  if (userRaw) {
    try {
      user = JSON.parse(userRaw);
    } catch {
      return null;
    }
  }

  if (!user || !user.id) return null;

  return {
    user,
    startParam: params.get('start_param') || '',
  };
}

export function getAuthFromRequest(req) {
  const headerInitData = req.headers['x-telegram-init-data'] || '';
  return verifyTelegramInitData(headerInitData);
}

export function makeShareCode() {
  return crypto.randomBytes(5).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
}

export function pickOrnamentTier(score, total) {
  if (total <= 0) return 'candy_cane';
  const pct = (score / total) * 100;
  if (pct >= 90) return 'golden_star';
  if (pct >= 70) return 'bauble';
  if (pct >= 40) return 'snowflake';
  return 'candy_cane';
}

export async function sendTelegramMessage(chatId, text, replyMarkup) {
  const botToken = process.env.BOT_TOKEN;
  if (!botToken) return;
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: replyMarkup,
    }),
  });
}
