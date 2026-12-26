// Runs on Vercel. Sends each request from the website to your Discord DMs.
// Needs DISCORD_TOKEN set in the Vercel project's environment variables, never in this folder.
// DISCORD_USER_ID is optional: without it, requests go to the bot's owner.

const DISCORD = 'https://discord.com/api/v10';
const MAX_BODY = 1_000_000;
const MAX_MESSAGE = 2000; // Discord's own limit for one message
const PER_MINUTE = 5;

// The file name tells the bot on your PC which tool it was and that it came from the online site.
const FILES = {
  'Games': 'heeka-online-games.txt',
  'Follower Explorer': 'heeka-online-follower-explorer.txt',
  'Game Joiner': 'heeka-online-game-joiner.txt',
};

// Basic spam protection. Vercel can run several copies, and each one counts separately.
let hits = new Map();
let resetAt = 0;
function tooMany(visitor) {
  const now = Date.now();
  if (now > resetAt) {
    hits = new Map();
    resetAt = now + 60_000;
  }
  const count = (hits.get(visitor) ?? 0) + 1;
  hits.set(visitor, count);
  return count > PER_MINUTE;
}

async function discord(path, options = {}) {
  const res = await fetch(DISCORD + path, {
    ...options,
    headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN?.trim()}`, ...options.headers },
  });
  if (!res.ok) throw new Error(`Discord answered ${res.status} for ${path.split('/')[1]}: ${await res.text()}`);
  return res.json();
}

async function recipientId() {
  const chosen = process.env.DISCORD_USER_ID?.trim();
  if (chosen) return chosen;
  const app = await discord('/applications/@me');
  return app.team ? app.team.owner_user_id : app.owner.id;
}

async function sendToOwner(tool, text) {
  const channel = await discord('/users/@me/channels', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient_id: await recipientId() }),
  });
  const heading = `**New Heeka request**\nTool: ${tool}\n`;
  let content = `${heading}They typed: ${text.replace(/[\\*_~`|]/g, '\\$&')}`;
  if (content.length > MAX_MESSAGE) content = `${heading}They typed a lot, so it's in the attached file.`;

  const form = new FormData();
  form.append('payload_json', JSON.stringify({ content, allowed_mentions: { parse: [] } }));
  form.append('files[0]', new Blob([text], { type: 'text/plain; charset=utf-8' }), FILES[tool]);
  await discord(`/channels/${channel.id}/messages`, { method: 'POST', body: form });
}

const fail = (status, error) => Response.json({ error }, { status });

export async function POST(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return fail(415, 'Something went wrong. Please try again.');
  }
  let data;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY) return fail(413, 'That is too long to send.');
    data = JSON.parse(body);
  } catch {
    return fail(400, 'Something went wrong. Please try again.');
  }
  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  if (!Object.hasOwn(FILES, data?.tool) || !text) return fail(400, 'Type something first.');
  const visitor = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (tooMany(visitor)) return fail(429, 'Too many requests. Wait a minute and try again.');
  try {
    await sendToOwner(data.tool, text);
    return Response.json({ ok: true });
  } catch (error) {
    console.error('Could not DM the owner:', error.message);
    return fail(503, "Your request wasn't sent. Please try again later.");
  }
}
