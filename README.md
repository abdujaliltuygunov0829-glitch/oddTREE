# OddTree — Christmas Quiz Tree Telegram Bot

A zero-dependency Vercel + Supabase Telegram Bot & Mini App where friends take your quiz (custom + ready-made questions) and hang score-based ornaments on your animated Christmas tree.

## Deploy to Vercel (3 Steps)

1. Push this folder to a new GitHub repository.
2. Import the repo in **Vercel → Add New → Project**, and add these **4 Environment Variables**:
   - `BOT_TOKEN` — your fresh BotFather API token
   - `SUPABASE_URL` — your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — your Supabase `service_role` key
   - `WEBHOOK_SECRET` — any random secret phrase (e.g. `my_oddtree_secret_2026`)
3. Click **Deploy**, copy your live `https://<project>.vercel.app` URL:
   - Paste it into **@BotFather → `@oddTREE_bot` → Mini Apps**.
   - Register the webhook by opening this URL once in your browser:
     ```
     https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://<project>.vercel.app/api/webhook&secret_token=<WEBHOOK_SECRET>
     ```
