// Barista City: "we miss you" reminders. Players opt in; after a day away they get at most one push per absence.
// Actions: key (VAPID public key), sub (save a subscription), seen (player opened/left the game), unsub, send (hourly cron), direct (CRM message to picked players).
import { createClient } from "jsr:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://apps.dijaedadula.com", "https://metalearnhub.github.io"];
const URLS: Record<string, string> = { beta: "https://apps.dijaedadula.com/games/barista-city/", dev: "https://metalearnhub.github.io/barista-city-dev/" };
const cors = (req: Request) => { const o = req.headers.get("origin") || ""; return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Vary": "Origin" }; };
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);
const pidOk = (p: unknown) => typeof p === "string" && /^p-[a-z0-9]{8,40}$/i.test(p);

async function cfg(k: string) { const { data } = await db.from("bc_push_config").select("v").eq("k", k).maybeSingle(); return data ? data.v : null; }
let server: webpush.ApplicationServer | null = null, pubKey = "";
async function app() {
  if (server) return server;
  let jwk = await cfg("vapid");
  if (!jwk) {
    const keys = await webpush.generateVapidKeys({ extractable: true });
    jwk = await webpush.exportVapidKeys(keys);
    await db.from("bc_push_config").upsert({ k: "vapid", v: jwk });
    if (!(await cfg("cron"))) await db.from("bc_push_config").upsert({ k: "cron", v: crypto.randomUUID() });
  }
  const keys = await webpush.importVapidKeys(jwk, { extractable: false });
  server = await webpush.ApplicationServer.new({ contactInformation: "mailto:hello@dijaedadula.com", vapidKeys: keys });
  pubKey = await webpush.exportApplicationServerKey(keys);
  return server;
}
function cleanHint(h: any) {
  h = h && typeof h === "object" ? h : {};
  return { claim: !!h.claim, mission: clip(h.mission, 80), stage: typeof h.stage === "number" ? h.stage : null, next: clip(h.next, 40), nextLv: typeof h.nextLv === "number" ? h.nextLv : null, lvl: typeof h.lvl === "number" ? h.lvl : null, art: clip(h.art, 20) };
}
function cleanSub(s: any) {
  if (!s || typeof s.endpoint !== "string" || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 600) return null;
  const k = s.keys || {}; if (typeof k.p256dh !== "string" || typeof k.auth !== "string" || k.p256dh.length > 200 || k.auth.length > 60) return null;
  return { endpoint: s.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } };
}
function message(h: any) {
  const opts: { title: string; body: string }[] = [];
  if (h.claim) opts.push({ title: "Your reward is waiting", body: "You have a mission reward to collect. Come grab your coins." });
  if (h.mission) opts.push({ title: "Your next mission is ready", body: `${h.mission}. The café is waiting for you.` });
  if (h.next && h.nextLv) opts.push({ title: "A new drink is close", body: `Reach level ${h.nextLv} to put the ${h.next} on your menu.` });
  if (h.art) opts.push({ title: "Time for some latte art", body: `Your ${h.art} could use another pour. Practice one today.` });
  opts.push({ title: "Your regulars miss you", body: "The café line is forming. Come back and pour a latte." });
  opts.push({ title: "Fresh beans just arrived", body: "Try a new recipe or chase your next quest today." });
  return h.claim ? opts[0] : opts[Math.floor(Math.random() * opts.length)];
}
function localHour(tz: string | null) {
  try { return +new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz || "Asia/Manila" }).format(new Date()); } catch { return 12; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "POST only" }, 405);
  let b: any; try { b = JSON.parse(await req.text()); } catch { return json(req, { error: "bad json" }, 400); }
  try {
    if (b.action === "key") { await app(); return json(req, { key: pubKey }); }
    if (b.action === "sub") {
      const sub = cleanSub(b.sub); if (!pidOk(b.pid) || !sub) return json(req, { error: "bad subscription" }, 400);
      await db.from("bc_push").delete().eq("endpoint", sub.endpoint).neq("pid", b.pid);
      const { error } = await db.from("bc_push").upsert({ pid: b.pid, endpoint: sub.endpoint, sub, env: b.env === "dev" ? "dev" : "beta", hint: cleanHint(b.hint), tz: clip(b.tz, 60), last_seen: new Date().toISOString(), fails: 0 });
      if (error) throw error; return json(req, { ok: true });
    }
    if (b.action === "seen") {
      if (!pidOk(b.pid)) return json(req, { error: "bad pid" }, 400);
      await db.from("bc_push").update({ last_seen: new Date().toISOString(), hint: cleanHint(b.hint), tz: clip(b.tz, 60) }).eq("pid", b.pid);
      return json(req, { ok: true });
    }
    if (b.action === "unsub") { if (pidOk(b.pid)) await db.from("bc_push").delete().eq("pid", b.pid); return json(req, { ok: true }); }
    if (b.action === "test") {   // one manual test the developer asked for: sends to Dev subscriptions made after test_after, then stops
      if (!b.key || b.key !== (await cfg("cron"))) return json(req, { error: "no" }, 403);
      const after = await cfg("test_after"); if (!after) return json(req, { ok: true, waiting: false });
      if (Date.now() - Date.parse(after) > 24 * 3600e3) { await db.from("bc_push_config").delete().eq("k", "test_after"); return json(req, { ok: true, expired: true }); }
      const { data: rows } = await db.from("bc_push").select("pid, sub, env, hint").eq("env", "dev").gt("created_at", after).limit(5);
      if (!rows || !rows.length) return json(req, { ok: true, waiting: true });
      const s = await app(); let sent = 0; const errs: string[] = [];
      for (const r of rows) {
        const m = message(r.hint || {});
        try { await s.subscribe(r.sub).pushTextMessage(JSON.stringify({ title: m.title, body: m.body + " (test)", url: URLS.dev }), { ttl: 3600, urgency: webpush.Urgency.High, topic: "bc-test" }); sent++; }
        catch (e: any) { errs.push(String(e && (e.message || e)).slice(0, 120)); }
      }
      if (sent) await db.from("bc_push_config").delete().eq("k", "test_after");
      return json(req, { ok: true, sent, errs });
    }
    if (b.action === "direct") {   // CRM: one message to the devices of picked players (crm-bc checks Dijae's sign-in and the live switch first)
      if (!b.key || b.key !== (await cfg("cron"))) return json(req, { error: "no" }, 403);
      const pids = (Array.isArray(b.pids) ? b.pids : []).filter(pidOk).slice(0, 2000);
      const title = clip(b.title, 120) || "Barista City", body = clip(b.body, 400) || "";
      const url = typeof b.url === "string" && Object.values(URLS).includes(b.url) ? b.url : URLS.beta;
      if (!pids.length) return json(req, { ok: true, sent: 0, failed: 0, gone: 0, errs: [] });
      const s = await app();
      const { data: rows } = await db.from("bc_push").select("pid, sub, fails").in("pid", pids);
      let sent = 0, gone = 0, failed = 0; const errs: string[] = [];
      for (const r of rows || []) {
        try { await s.subscribe(r.sub).pushTextMessage(JSON.stringify({ title, body, url }), { ttl: 24 * 3600, urgency: webpush.Urgency.Normal, topic: "bc-crm" }); sent++; }
        catch (e: any) {
          const g = e && typeof e.isGone === "function" ? e.isGone() : /410|404/.test(String(e && (e.message || e)));
          if (g) { await db.from("bc_push").delete().eq("pid", r.pid); gone++; } else { failed++; errs.push(String(e && (e.message || e)).slice(0, 120)); }
        }
      }
      return json(req, { ok: true, sent, gone, failed, missing: pids.length - (rows || []).length, errs });
    }
    if (b.action === "send") {
      if (!b.key || b.key !== (await cfg("cron"))) return json(req, { error: "no" }, 403);
      const s = await app();
      const day = new Date(Date.now() - 24 * 3600e3).toISOString();
      const { data: rows } = await db.from("bc_push").select("pid, sub, env, hint, tz, last_seen, last_notified, fails").lt("last_seen", day).order("last_seen", { ascending: false }).limit(1000);
      let sent = 0, gone = 0, later = 0, failed = 0;
      for (const r of rows || []) {
        if (r.last_notified && Date.parse(r.last_notified) >= Date.parse(r.last_seen)) continue;          // one reminder per time away
        const hr = localHour(r.tz); if (hr < 9 || hr >= 20) { later++; continue; }  // only at a friendly local hour
        const m = message(r.hint || {});
        try {
          await s.subscribe(r.sub).pushTextMessage(JSON.stringify({ title: m.title, body: m.body, url: URLS[r.env] || URLS.beta }), { ttl: 12 * 3600, urgency: webpush.Urgency.Normal, topic: "bc-miss" });
          await db.from("bc_push").update({ last_notified: new Date().toISOString(), fails: 0 }).eq("pid", r.pid); sent++;
        } catch (e: any) {
          const gone410 = e && typeof e.isGone === "function" ? e.isGone() : /410|404/.test(String(e && (e.message || e)));
          if (gone410) { await db.from("bc_push").delete().eq("pid", r.pid); gone++; }
          else if ((r.fails || 0) >= 9) { await db.from("bc_push").delete().eq("pid", r.pid); failed++; }
          else { await db.from("bc_push").update({ fails: (r.fails || 0) + 1 }).eq("pid", r.pid); failed++; }
        }
      }
      return json(req, { ok: true, checked: (rows || []).length, sent, gone, later, failed });
    }
    return json(req, { error: "unknown action" }, 400);
  } catch (e: any) { return json(req, { error: String(e && e.message || e).slice(0, 200) }, 500); }
});
