// Lightweight automated screening. Posts that score high are held for a moderator
// (flagged + hidden) instead of appearing in feeds. Tune or replace with a moderation API.
const SALES = /\b(buy now|discount code|promo code|dm me for|limited offer|order now|whatsapp|telegram)\b/i;
const CURE = /\b(miracle|cure[sd]? (my|your)? ?fibro|guaranteed (relief|cure)|reverse(d)? fibromyalgia)\b/i;

export function screen(text: string): { score: number; hold: boolean } {
  let score = 0;
  const links = (text.match(/https?:\/\//g) ?? []).length;
  if (links > 2) score += 2;
  if (SALES.test(text)) score += 2;
  if (CURE.test(text)) score += 2;
  if (/(.)\1{9,}/.test(text)) score += 1;
  if (text.length > 40 && text === text.toUpperCase()) score += 1;
  return { score, hold: score >= 3 };
}
