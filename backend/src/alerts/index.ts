/**
 * Telegram / Discord alert hooks. No-op if env vars are not set.
 */
import axios from 'axios';
import { CFG } from '../config.js';

export async function sendAlert(text: string): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (CFG.telegramToken && CFG.telegramChatId) {
    jobs.push(
      axios.post(`https://api.telegram.org/bot${CFG.telegramToken}/sendMessage`, {
        chat_id: CFG.telegramChatId,
        text,
        parse_mode: 'Markdown',
      }).catch((e) => console.warn('[alert] telegram failed', e.message)),
    );
  }
  if (CFG.discordWebhook) {
    jobs.push(
      axios.post(CFG.discordWebhook, { content: text }).catch((e) =>
        console.warn('[alert] discord failed', e.message),
      ),
    );
  }
  await Promise.all(jobs);
}
