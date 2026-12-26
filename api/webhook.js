import { sendTelegramMessage } from '../lib/telegram.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).json({ ok: true, status: 'OddTree webhook is alive' });
  }

  // Verify Telegram webhook secret token when configured
  const expectedSecret = process.env.WEBHOOK_SECRET;
  const receivedSecret = req.headers['x-telegram-bot-api-secret-token'];
  if (expectedSecret && receivedSecret !== expectedSecret) {
    return res.status(401).json({ ok: false, error: 'Unauthorized webhook' });
  }

  try {
    const update = req.body;
    const message = update?.message;
    if (!message || !message.chat) {
      return res.status(200).json({ ok: true });
    }

    const chatId = message.chat.id;
    const text = (message.text || '').trim();
    const firstName = message.from?.first_name || 'friend';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const baseUrl = `https://${host}`;

    if (text.startsWith('/start')) {
      const parts = text.split(/\s+/);
      const startParam = parts[1] || '';

      if (startParam.startsWith('tree_')) {
        const shareCode = startParam.slice(5);
        await sendTelegramMessage(
          chatId,
          `🎄 Hey <b>${escapeHtml(firstName)}</b>!\nYour friend invited you to take their quiz and hang a special ornament on their Christmas tree.\n\nTap below to play:`,
          {
            inline_keyboard: [
              [
                {
                  text: '✨ Take Quiz & Hang Ornament',
                  web_app: { url: `${baseUrl}/?tree=${encodeURIComponent(shareCode)}` },
                },
              ],
            ],
          }
        );
      } else {
        await sendTelegramMessage(
          chatId,
          `🎄 Welcome to <b>OddTree</b>, <b>${escapeHtml(firstName)}</b>!\n\nBuild a quiz about yourself with <b>custom questions</b> and <b>ready-made packs</b>, share your link, and watch friends earn ornaments for your Christmas tree based on how well they know you.`,
          {
            inline_keyboard: [
              [
                {
                  text: '🎄 Open My Christmas Tree',
                  web_app: { url: baseUrl },
                },
              ],
            ],
          }
        );
      }
    } else {
      await sendTelegramMessage(
        chatId,
        `🎄 Tap the button below to open your Christmas tree, edit your quiz, or share your link with friends!`,
        {
          inline_keyboard: [
            [
              {
                text: '🎄 Open OddTree',
                web_app: { url: baseUrl },
              },
            ],
          ],
        }
      );
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Webhook error:', err);
    return res.status(200).json({ ok: true });
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
