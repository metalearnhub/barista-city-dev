// Barista City Beta: consent log, one-time download links, CSAT, feedback, ratings, update emails, opt-in gameplay stats
// and early-access features unlocked per device by an emailed invite (features / invite / claim); CRM inbox (inbox / inbox_read).
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://apps.dijaedadula.com", "https://metalearnhub.github.io"];
const GAMES: Record<string, string> = { "https://apps.dijaedadula.com": "https://apps.dijaedadula.com/games/barista-city/", "https://metalearnhub.github.io": "https://metalearnhub.github.io/barista-city/games/barista-city/" };
const CONSENT = "bc-beta-1.0-2026-12-28";

function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Vary": "Origin" };
}
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);
function clientIp(req: Request) {
  const f = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "";
  return f.split(",")[0].trim().slice(0, 64) || null;
}
async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
}
function cleanDevice(d: any) {
  d = d && typeof d === "object" ? d : {};
  return { ua: clip(d.ua, 300), platform: clip(d.platform, 60), screen: clip(d.screen, 30), dpr: typeof d.dpr === "number" ? d.dpr : null, mem: typeof d.mem === "number" ? d.mem : null, touch: !!d.touch, standalone: !!d.standalone };
}
const devKey = (d: any, tz: string | null, lang: string | null, ip: string | null) => sha([d.ua, d.platform, d.screen, d.dpr, tz, lang, ip].join("|"));
async function geo(ip: string | null) {
  if (!ip) return {};
  try {
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,city,region`, { signal: AbortSignal.timeout(2500) });
    const j = await r.json();
    return j && j.success ? { country: clip(j.country, 60), city: clip(j.city, 80), region: clip(j.region, 80) } : {};
  } catch { return {}; }
}
function newToken() {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const mask = (e: string) => { const [u, d] = String(e || "").split("@"); return u && d ? u[0] + "***@" + d : ""; };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, PID = /^[a-z0-9-]{16,40}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method === "GET") {                                        // one-click unsubscribe from the link in our emails: ?u=<unsub_token>
    const u = new URL(req.url).searchParams.get("u") || "";
    const txt = (t: string, st = 200) => new Response(t, { status: st, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (!UUID.test(u)) return txt("This unsubscribe link isn't complete. Write to hello@dijaedadula.com and we'll take you off the list.", 400);
    const { data } = await db.from("bc_emails").update({ unsubscribed_at: new Date().toISOString(), early_access: false }).eq("unsub_token", u).select("email");
    return txt(data && data.length ? "Done. " + mask(data[0].email) + " won't get Barista City emails any more. Your game keeps working as before." : "We couldn't find that address. Write to hello@dijaedadula.com and we'll take you off the list.");
  }
  if (req.method !== "POST") return json(req, { error: "POST only" }, 405);
  let b: any; try { b = await req.json(); } catch { return json(req, { error: "bad json" }, 400); }
  const GAME = GAMES[req.headers.get("origin") || ""] || GAMES["https://apps.dijaedadula.com"];
  const ip = clientIp(req), tz = clip(b.tz, 60), lang = clip(b.lang, 20), dev = cleanDevice(b.device);

  try {
    if (b.action === "consent") {
      if (b.agree !== true) return json(req, { error: "You need to agree first." }, 400);
      await db.from("bc_tokens").delete().lt("created_at", ago(365 * 864e5));          // keep 12 months at most
      const { count } = await db.from("bc_tokens").select("id", { count: "exact", head: true }).eq("ip", ip).gt("created_at", ago(864e5));
      if ((count || 0) >= 8) return json(req, { error: "Too many links from this network today. Try again tomorrow." }, 429);
      const dh = await devKey(dev, tz, lang, ip);
      const { data: prev } = await db.from("bc_tokens").select("token, opened_at, downloaded_at, created_at").eq("device_hash", dh).order("created_at", { ascending: false }).limit(1);
      const p = prev && prev[0];
      if (p && p.downloaded_at) return json(req, { status: "already", game: GAME });
      if (p && !p.opened_at) return json(req, { status: "issued", token: p.token, again: true });
      const g = await geo(ip), token = newToken();
      const { error } = await db.from("bc_tokens").insert({ token, consent_version: CONSENT, ip, tz, lang, device: dev, device_hash: dh, ...g });
      if (error) throw error;
      return json(req, { status: "issued", token, country: g.country || null, city: g.city || null });
    }

    if (b.action === "open" || b.action === "downloaded") {
      const token = clip(b.token, 64); if (!token) return json(req, { status: "invalid" }, 400);
      const { data: rows } = await db.from("bc_tokens").select("*").eq("token", token).limit(1);
      const t = rows && rows[0]; if (!t) return json(req, { status: "invalid" });
      const dh = await devKey(dev, tz, lang, ip);
      if (b.action === "downloaded") {
        if (t.opened_device_hash !== dh) return json(req, { status: "used" });
        if (!t.downloaded_at) await db.from("bc_tokens").update({ downloaded_at: new Date().toISOString() }).eq("id", t.id);
        return json(req, { status: "ok" });
      }
      if (!t.opened_at) {
        await db.from("bc_tokens").update({ opened_at: new Date().toISOString(), opened_ip: ip, opened_device_hash: dh, open_count: 1 }).eq("id", t.id);
        return json(req, { status: "ok", game: GAME, token });
      }
      // already opened: the same device may come back for 15 minutes to finish the download, nobody else
      const fresh = Date.now() - new Date(t.opened_at).getTime() < 15 * 6e4;
      if (t.opened_device_hash === dh && fresh && !t.downloaded_at) {
        await db.from("bc_tokens").update({ open_count: (t.open_count || 1) + 1 }).eq("id", t.id);
        return json(req, { status: "ok", game: GAME, token });
      }
      return json(req, { status: "used", game: t.opened_device_hash === dh ? GAME : null });
    }

    if (b.action === "feedback") {
      const kind = b.kind === "delete" ? "delete" : b.kind === "csat" ? "csat" : "feedback";
      const Q: Record<string, string[]> = { ease: ["1", "2", "3", "4", "5"], art: ["1", "2", "3", "4", "5"], realism: ["1", "2", "3", "4", "5"], recommend: ["yes", "maybe", "no"], who: ["barista", "home brewer", "coffee lover", "just for fun"], device: ["phone", "tablet", "computer"] };
      let csat: Record<string, string> | null = null;
      if (kind === "csat" && b.csat && typeof b.csat === "object") { csat = {}; for (const k of Object.keys(Q)) { const v = String(b.csat[k] ?? ""); if (Q[k].includes(v)) csat[k] = v; } }
      const rating = Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 5 ? b.rating : null;
      const message = clip(b.message, 2000), email = clip(b.email, 200);
      if (!rating && !message && kind !== "delete") return json(req, { error: "Pick a rating or write a note." }, 400);
      const { count } = await db.from("bc_feedback").select("id", { count: "exact", head: true }).eq("ip", ip).gt("created_at", ago(864e5));
      if ((count || 0) >= 20) return json(req, { error: "Thanks, that's plenty for today." }, 429);
      const { error } = await db.from("bc_feedback").insert({ kind, rating, csat, message, email, version: clip(b.version, 30), device: dev, ip });
      if (error) throw error;
      return json(req, { status: "ok" });
    }

    if (b.action === "email") {
      const email = (clip(b.email, 200) || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(req, { error: "That email doesn't look right." }, 400);
      if (b.agree !== true) return json(req, { error: "Tick the box to get update emails." }, 400);
      const row: any = { email, source: clip(b.source, 30), version: clip(b.version, 30), consent_text: clip(b.consent_text, 300), ip, unsubscribed_at: null };
      if (b.early === true) row.early_access = true;                       // also wants invites to try new features first
      const epid = clip(b.pid, 40); if (epid && /^[a-z0-9-]{16,40}$/.test(epid)) row.pid = epid;
      const etok = clip(b.token, 64); if (etok && /^[A-Za-z0-9_-]{10,64}$/.test(etok)) row.dl_token = etok;   // download page: ties the email to that download link
      const { error } = await db.from("bc_emails").upsert(row, { onConflict: "email" });
      if (error) throw error;
      return json(req, { status: "ok", masked: mask(email) });
    }
    if (b.action === "email_status" || b.action === "early") {       // does this device already have an email on file? / one-tap early access with it
      const pid = clip(b.pid, 40) || ""; if (!PID.test(pid)) return json(req, { has: false });
      const { data: rows } = await db.from("bc_emails").select("id,email,early_access").eq("pid", pid).is("unsubscribed_at", null).order("created_at", { ascending: false }).limit(1);
      let r: any = rows && rows[0];
      const tok = clip(b.token, 64) || "";
      if (!r && /^[A-Za-z0-9_-]{10,64}$/.test(tok)) {                  // email left on the download page: find it by that download link, then tie it to this device
        const { data: t2 } = await db.from("bc_emails").select("id,email,early_access").eq("dl_token", tok).is("unsubscribed_at", null).limit(1);
        r = t2 && t2[0]; if (r) await db.from("bc_emails").update({ pid }).eq("id", r.id).is("pid", null);
      }
      if (!r) return json(req, { has: false });
      if (b.action === "early" && !r.early_access) await db.from("bc_emails").update({ early_access: true }).eq("id", r.id);
      return json(req, { has: true, masked: mask(r.email), early: b.action === "early" ? true : !!r.early_access });
    }
    if (b.action === "features" || b.action === "invite" || b.action === "claim") {     // early access: a feature turns on only for devices that claimed an emailed invite
      const pid = clip(b.pid, 40) || "";
      if (!/^[a-z0-9-]{16,40}$/.test(pid)) return json(req, { error: "bad id" }, 400);
      if (b.action === "features") {
        const { data: all } = await db.from("bc_features").select("id").eq("released_to_all", true);
        const { data: g } = await db.from("bc_feature_grants").select("feature").eq("pid", pid).is("revoked_at", null);
        return json(req, { status: "ok", features: [...new Set([...(all || []).map((x: any) => x.id), ...(g || []).map((x: any) => x.feature)])] });
      }
      const token = clip(b.token, 64) || "";
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return json(req, { status: "invalid" });
      const { data: inv } = await db.from("bc_feature_invites").select("token, feature, email, expires_at, max_devices, revoked_at, bc_features(name, about)").eq("token", token).maybeSingle();
      if (!inv) return json(req, { status: "invalid" });
      const f: any = (inv as any).bc_features || {};
      const info = { feature: inv.feature, name: f.name || inv.feature, about: f.about || "" };
      const { data: mine } = await db.from("bc_feature_grants").select("id, revoked_at").eq("feature", inv.feature).eq("pid", pid).maybeSingle();
      if (mine && !mine.revoked_at) return json(req, { status: "already", ...info });
      if (inv.revoked_at) return json(req, { status: "revoked", ...info });
      if (Date.parse(inv.expires_at) < Date.now()) return json(req, { status: "expired", ...info });
      const { count } = await db.from("bc_feature_grants").select("id", { count: "exact", head: true }).eq("invite_token", token).is("revoked_at", null);
      const left = Math.max(0, (inv.max_devices || 1) - (count || 0));
      if (!left) return json(req, { status: "full", ...info });
      if (b.action === "invite") return json(req, { status: "ok", devices_left: left, ...info });
      const grant = { feature: inv.feature, pid, email: inv.email, invite_token: token, device: dev, granted_at: new Date().toISOString(), revoked_at: null };
      const { error } = await db.from("bc_feature_grants").upsert(grant, { onConflict: "feature,pid" });
      if (error) throw error;
      return json(req, { status: "ok", devices_left: left - 1, ...info });
    }
    if (b.action === "inbox" || b.action === "inbox_read") {        // notifications and messages Dijae sends from the CRM to this device (game build 98+)
      const pid = clip(b.pid, 40) || "";
      if (!PID.test(pid)) return json(req, { error: "bad id" }, 400);
      if (b.action === "inbox_read") {
        const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 100);
        if (ids.length) await db.from("bc_inbox").update({ read_at: new Date().toISOString() }).eq("pid", pid).in("id", ids).is("read_at", null);
        return json(req, { status: "ok" });
      }
      const { data } = await db.from("bc_inbox").select("id,kind,title,body,link,created_at,seen_at,read_at").eq("pid", pid).gt("created_at", ago(60 * 864e5)).order("created_at", { ascending: false }).limit(50);
      const fresh = (data || []).filter((r: any) => !r.seen_at).map((r: any) => r.id);
      if (fresh.length) await db.from("bc_inbox").update({ seen_at: new Date().toISOString() }).in("id", fresh);
      return json(req, { status: "ok", items: data || [] });
    }
    if (b.action === "stats" || b.action === "stats_delete") {        // gameplay stats, only sent after the player agreed in the game
      const pid = clip(b.pid, 40) || "";
      if (!/^[a-z0-9-]{16,40}$/.test(pid)) return json(req, { error: "bad id" }, 400);
      if (b.action === "stats_delete") { await db.from("bc_players").delete().eq("id", pid); return json(req, { status: "ok" }); }
      // open and shift are kept as events; sync only refreshes the player's latest snapshot (name change, a latte art pour, leaving the app)
      const evs = (Array.isArray(b.events) ? b.events : []).slice(0, 30).filter((e: any) => e && (e.kind === "open" || e.kind === "shift" || e.kind === "sync"));
      if (!evs.length) return json(req, { status: "ok", n: 0 });
      const keep = evs.filter((e: any) => e.kind !== "sync");
      if (keep.length) {
        const { count } = await db.from("bc_player_events").select("id", { count: "exact", head: true }).eq("player_id", pid).gt("at", ago(36e5));
        if ((count || 0) >= 120) return json(req, { error: "slow down" }, 429);
      }
      const num = (v: unknown, lo = -1e9, hi = 1e9) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null; };
      const int = (v: unknown, hi = 1e9) => { const x = num(v, 0, hi); return x == null ? null : Math.round(x); };
      const small = (o: unknown) => { try { const t = JSON.stringify(o ?? null); return t.length <= 12000 ? JSON.parse(t) : null; } catch { return null; } };
      const when = (v: unknown) => { const t = Date.parse(String(v || "")); return Number.isFinite(t) && t > Date.now() - 30 * 864e5 && t < Date.now() + 6e5 ? new Date(t).toISOString() : new Date().toISOString(); };
      const rows = evs.map((e: any) => ({ player_id: pid, at: when(e.at), kind: e.kind, data: small({ snap: e.snap, shift: e.shift }) }));
      const last = rows.reduce((a: any, r: any) => (r.at > a.at ? r : a), rows[0]), snap = (evs.find((e: any) => when(e.at) === last.at) || evs[evs.length - 1]).snap || {};
      const st = snap.stats || {}, ab = st.artBest || {};
      const { data: old } = await db.from("bc_players").select("id, country, opens, last_seen").eq("id", pid).maybeSingle();
      if (!keep.length && old && old.last_seen && Date.parse(old.last_seen) > Date.now() - 1000) return json(req, { status: "ok", n: 0, skipped: true });
      const g = old && old.country ? {} : await geo(ip);
      const row: any = {
        id: pid, name: clip(b.name, 40), env: clip(b.env, 10), version: clip(b.version, 30), build: int(b.build, 1e6), token: clip(b.token, 64) || undefined,
        device: dev, tz, lang, ip, ...g, last_seen: last.at,
        lvl: int(snap.lvl, 999), xp: int(snap.xp), coins: int(snap.coins), rep: num(snap.rep, 0, 5), mode: clip(snap.mode, 12),
        shifts: int(st.shifts), served: int(st.served), five: int(st.five), walkouts: int(st.walkouts), best_shift: int(st.bestShift), best_streak: int(st.bestStreak),
        best_combo: int(st.bestCombo), perfect_shots: int(st.perfectShots), quests: int(st.quests), clean_shifts: int(st.cleanShifts), play_sec: int(st.playSec),
        art_heart: ab.heart ? int(ab.heart.s * 100, 100) : null, art_tulip: ab.tulip ? int(ab.tulip.s * 100, 100) : null, art_rosetta: ab.rosetta ? int(ab.rosetta.s * 100, 100) : null,
        snap: small(snap), opens: ((old && old.opens) || 0) + rows.filter((r: any) => r.kind === "open").length,
      };
      if (row.token === undefined) delete row.token;
      const { error: e1 } = await db.from("bc_players").upsert(row, { onConflict: "id" });
      if (e1) throw e1;
      const save = rows.filter((r: any) => r.kind !== "sync");
      if (save.length) { const { error: e2 } = await db.from("bc_player_events").insert(save); if (e2) throw e2; }
      await db.from("bc_player_events").delete().lt("at", ago(365 * 864e5));
      return json(req, { status: "ok", n: rows.length, kept: save.length });
    }
    return json(req, { error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json(req, { error: "Something went wrong. Please try again." }, 500);
  }
});
