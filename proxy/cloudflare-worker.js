/**
 * Plugg – kalenderproxy för Cloudflare Workers (gratis)
 *
 * Varför? De flesta kalendertjänster (Google, Outlook m.fl.) tillåter inte att en
 * webbsida hämtar en .ics-kalender direkt (CORS). Den här lilla proxyn hämtar
 * kalendern åt dig och lämnar över den till din Plugg-sida.
 *
 * Säkerhet:
 *  - Svarar bara sidor som står i ALLOWED_ORIGINS.
 *  - Släpper bara igenom innehåll som faktiskt är en iCalendar-fil (BEGIN:VCALENDAR),
 *    så den kan inte användas som en allmän proxy.
 *  - Sparar och loggar ingenting.
 *
 * Installation: se README → "Kalenderproxy".
 */

// Ändra till adressen där DIN Plugg-sida ligger (utan snedstreck på slutet).
// Lägg till 'null' om du även öppnar index.html direkt som fil på datorn.
const ALLOWED_ORIGINS = [
  'https://robintranberg.github.io',
  'http://localhost:8000',
];

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const reply = (body, status, extra = {}) => new Response(body, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return reply('Endast GET stöds', 405);
    if (!allowed) return reply('Den här sidan får inte använda proxyn (lägg till den i ALLOWED_ORIGINS)', 403);

    const raw = new URL(request.url).searchParams.get('url') || '';
    let target;
    try { target = new URL(raw.replace(/^webcals?:\/\//i, 'https://')); } catch (e) { return reply('Ogiltig adress', 400); }
    if (target.protocol !== 'https:' && target.protocol !== 'http:') return reply('Endast http(s)-adresser stöds', 400);

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        headers: { 'Accept': 'text/calendar, text/plain;q=0.9, */*;q=0.1', 'User-Agent': 'Plugg-kalenderproxy/1.0' },
        redirect: 'follow',
      });
    } catch (e) {
      return reply('Kunde inte nå kalenderservern', 502);
    }
    if (!upstream.ok) return reply(`Kalenderservern svarade ${upstream.status}`, 502);

    const len = Number(upstream.headers.get('Content-Length') || 0);
    if (len > MAX_BYTES) return reply('Kalendern är för stor', 413);
    const text = await upstream.text();
    if (text.length > MAX_BYTES) return reply('Kalendern är för stor', 413);
    if (!/BEGIN:VCALENDAR/i.test(text.slice(0, 5000))) return reply('Adressen gav ingen iCalendar-fil', 422);

    return reply(text, 200, { 'Content-Type': 'text/calendar; charset=utf-8' });
  },
};
