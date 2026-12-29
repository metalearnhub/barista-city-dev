import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Barista City numbers for the CRM. Same sign-in session as the crm function.
// Read: bc.stats, bc.players, bc.player. Early access: bc.invite (make an invite link), bc.invite_revoke, bc.grant_revoke.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const GAME_URL: Record<string, string> = { dev: "https://metalearnhub.github.io/barista-city-dev/", beta: "https://apps.dijaedadula.com/games/barista-city/" };
async function sha256(s: string) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join(""); }
function j(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } }); }

function devLabel(d: any): string {
  const ua = String(d && d.ua || "");
  const os = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "Other";
  const br = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /FBAN|FBAV|Instagram/.test(ua) ? "In-app" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return br ? os + " · " + br : os;
}
function count(xs: string[]) { const m: Record<string, number> = {}; xs.forEach((x) => { if (x) m[x] = (m[x] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => ({ k, n })); }
const avg = (xs: number[]) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : null;
const day = (s: string) => new Date(new Date(s).getTime() + 8 * 3600e3).toISOString().slice(0, 10);   // Manila day
// Farm, bean, calibration and certificate summary from a player's latest snapshot (game build 76+).
function farmSum(snap: any) {
  const f = snap && snap.farm; const beans = f && f.beans ? Object.values(f.beans) as any[] : [];
  const partners = f && f.partners ? Object.values(f.partners) as any[] : [];
  return {
    feats: Array.isArray(snap && snap.feat) ? snap.feat : [],
    farms: partners.length, top_trust: partners.reduce((a, p) => Math.max(a, p.trust || 0), 0),
    bean_cups: beans.reduce((a, b) => a + (b.cups || 0), 0), grams: beans.reduce((a, b) => a + (b.grams || 0), 0),
    cal_best: beans.reduce((a, b) => Math.max(a, b.calBest || 0), 0), certs: f ? (f.certs || 0) : 0, mastery: f ? (f.mastery || 0) : 0,
    jn_stage: snap && snap.jn ? snap.jn.stage : null, jn_total: snap && snap.jn ? (snap.jn.total || null) : null, jn_name: snap && snap.jn ? (snap.jn.name || null) : null,
  };
}
function newToken() { const b = crypto.getRandomValues(new Uint8Array(18)); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  const h = req.headers.get("authorization") || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (tok.length < 20) return j({ error: "unauthorized" }, 401);
  const { data: s } = await db.from("crm_sessions").select("expires_at").eq("token_hash", await sha256(tok)).maybeSingle();
  if (!s || new Date(s.expires_at).getTime() < Date.now()) return j({ error: "unauthorized" }, 401);
  let b: any = {};
  try { b = await req.json(); } catch { return j({ error: "bad json" }, 400); }

  if (b.action === "bc.invite") {                     // makes a one-time invite link; Dijae sends it from his own mail
    const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return j({ error: "That email doesn't look right." }, 400);
    const feature = String(b.feature || "farms").slice(0, 40), env = b.env === "dev" ? "dev" : "beta";
    const { data: f } = await db.from("bc_features").select("id,name").eq("id", feature).maybeSingle();
    if (!f) return j({ error: "Unknown feature" }, 400);
    const token = newToken();
    const { error } = await db.from("bc_feature_invites").insert({ token, feature, email, expires_at: new Date(Date.now() + 60 * 864e5).toISOString(), sent_at: b.mark_sent ? new Date().toISOString() : null });
    if (error) return j({ error: error.message }, 500);
    return j({ token, email, feature: f.id, name: f.name, link: GAME_URL[env] + "?unlock=" + token });
  }
  if (b.action === "bc.invite_bulk") {                // a group: everyone with an email, early-access opt-ins, one game version, or picked emails
    const feature = String(b.feature || "farms").slice(0, 40), env = b.env === "dev" ? "dev" : "beta", aud = String(b.audience || "");
    const { data: f } = await db.from("bc_features").select("id,name").eq("id", feature).maybeSingle();
    if (!f) return j({ error: "Unknown feature" }, 400);
    const { data: em } = await db.from("bc_emails").select("email,version,early_access,unsubscribed_at,pid").is("unsubscribed_at", null).limit(5000);
    const E = em || [];
    let list: string[] = [];
    if (aud === "all") list = E.map((r: any) => r.email);
    else if (aud === "early") list = E.filter((r: any) => r.early_access).map((r: any) => r.email);
    else if (aud === "version") {
      const v = String(b.version || "");
      const { data: pv } = await db.from("bc_players").select("id").eq("version", v).limit(5000);
      const pids = new Set((pv || []).map((x: any) => x.id));
      list = E.filter((r: any) => r.version === v || (r.pid && pids.has(r.pid))).map((r: any) => r.email);
    } else if (aud === "picked") list = (Array.isArray(b.emails) ? b.emails : []).map((x: any) => String(x || "").trim().toLowerCase()).filter((x: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x));
    else return j({ error: "Pick who to invite" }, 400);
    list = [...new Set(list.map((x) => x.toLowerCase()))].slice(0, 500);
    let skipped = 0;
    if (b.skip_invited !== false && list.length) {
      const now = new Date().toISOString();
      const [{ data: iv }, { data: gv }] = await Promise.all([
        db.from("bc_feature_invites").select("email").eq("feature", feature).is("revoked_at", null).gt("expires_at", now).in("email", list),
        db.from("bc_feature_grants").select("email").eq("feature", feature).is("revoked_at", null).in("email", list),
      ]);
      const had = new Set([...(iv || []), ...(gv || [])].map((x: any) => String(x.email || "").toLowerCase()));
      const before = list.length; list = list.filter((x) => !had.has(x)); skipped = before - list.length;
    }
    const rows = list.map((email) => ({ token: newToken(), feature, email, expires_at: new Date(Date.now() + 60 * 864e5).toISOString() }));
    if (rows.length) { const { error } = await db.from("bc_feature_invites").insert(rows); if (error) return j({ error: error.message }, 500); }
    return j({ name: f.name, feature, skipped, invites: rows.map((r) => ({ email: r.email, token: r.token, link: GAME_URL[env] + "?unlock=" + r.token })) });
  }
  if (b.action === "bc.invites_sent") { const t = (Array.isArray(b.tokens) ? b.tokens : []).map((x: any) => String(x).slice(0, 64)).slice(0, 500); if (t.length) await db.from("bc_feature_invites").update({ sent_at: new Date().toISOString() }).in("token", t); return j({ ok: true }); }
  if (b.action === "bc.invite_sent") { await db.from("bc_feature_invites").update({ sent_at: new Date().toISOString() }).eq("token", String(b.token || "").slice(0, 64)); return j({ ok: true }); }
  if (b.action === "bc.invite_revoke") { await db.from("bc_feature_invites").update({ revoked_at: new Date().toISOString() }).eq("token", String(b.token || "").slice(0, 64)); return j({ ok: true }); }
  if (b.action === "bc.grant_revoke") { await db.from("bc_feature_grants").update({ revoked_at: new Date().toISOString() }).eq("id", Number(b.id) || 0); return j({ ok: true }); }

  if (b.action === "bc.players") {
    const [{ data, error }, { data: gr }] = await Promise.all([
      db.from("bc_players").select("id,name,env,version,build,country,city,lang,device,lvl,xp,coins,rep,mode,shifts,served,five,walkouts,best_shift,best_streak,best_combo,perfect_shots,quests,clean_shifts,art_heart,art_tulip,art_rosetta,play_sec,opens,first_seen,last_seen,snap").order("last_seen", { ascending: false }).limit(2000),
      db.from("bc_feature_grants").select("pid,feature,email").is("revoked_at", null),
    ]);
    if (error) return j({ error: error.message }, 500);
    const G: Record<string, any[]> = {}; (gr || []).forEach((g: any) => { (G[g.pid] = G[g.pid] || []).push(g); });
    return j({ players: (data || []).map((p: any) => { const { snap, ...rest } = p; return { ...rest, device: devLabel(p.device), ...farmSum(snap), grants: (G[p.id] || []).map((g) => g.feature), invite_email: (G[p.id] || [])[0]?.email || null }; }) });
  }
  if (b.action === "bc.player") {
    const id = String(b.id || "").slice(0, 40);
    const [{ data: p, error }, { data: ev }, { data: gr }] = await Promise.all([
      db.from("bc_players").select("*").eq("id", id).maybeSingle(),
      db.from("bc_player_events").select("at,kind,data").eq("player_id", id).order("at", { ascending: false }).limit(300),
      db.from("bc_feature_grants").select("id,feature,email,granted_at,revoked_at,device").eq("pid", id),
    ]);
    if (error || !p) return j({ error: "Player not found" }, 404);
    delete p.ip;
    return j({ player: { ...p, device_label: devLabel(p.device), sum: farmSum(p.snap) }, events: ev || [], grants: (gr || []).map((g: any) => ({ ...g, device: devLabel(g.device) })) });
  }
  if (b.action !== "bc.stats") return j({ error: "unknown action" }, 400);
  try {
    const [t, f, e, pc, pa, inv, gr, feats, snaps] = await Promise.all([
      db.from("bc_tokens").select("created_at,country,city,region,lang,device,opened_at,downloaded_at,open_count").order("created_at", { ascending: false }).limit(5000),
      db.from("bc_feedback").select("id,created_at,kind,rating,message,email,version,device,country,csat").order("created_at", { ascending: false }).limit(2000),
      db.from("bc_emails").select("id,created_at,email,source,version,unsubscribed_at,early_access,pid").order("created_at", { ascending: false }).limit(5000),
      db.from("bc_players").select("id", { count: "exact", head: true }),
      db.from("bc_players").select("id", { count: "exact", head: true }).gt("last_seen", new Date(Date.now() - 7 * 864e5).toISOString()),
      db.from("bc_feature_invites").select("token,feature,email,created_at,expires_at,sent_at,revoked_at,max_devices").order("created_at", { ascending: false }).limit(2000),
      db.from("bc_feature_grants").select("id,feature,pid,email,invite_token,granted_at,revoked_at,device").order("granted_at", { ascending: false }).limit(5000),
      db.from("bc_features").select("id,name,released_to_all"),
      db.from("bc_players").select("id,name,snap").limit(2000),
    ]);
    if (t.error) throw t.error; if (f.error) throw f.error; if (e.error) throw e.error;
    const T = t.data || [], F = f.data || [], E = e.data || [], I = inv.data || [], GR = gr.data || [], FE = feats.data || [], SN = snaps.data || [];
    const names: Record<string, string> = {}; SN.forEach((p: any) => { names[p.id] = p.name || ""; });
    // last 30 days, Manila time
    const days: { d: string; links: number; downloads: number; emails: number }[] = [];
    for (let i = 29; i >= 0; i--) days.push({ d: day(new Date(Date.now() - i * 864e5).toISOString()), links: 0, downloads: 0, emails: 0 });
    const ix: Record<string, number> = {}; days.forEach((x, i) => ix[x.d] = i);
    T.forEach((r: any) => { const a = ix[day(r.created_at)]; if (a != null) days[a].links++; if (r.downloaded_at) { const k = ix[day(r.downloaded_at)]; if (k != null) days[k].downloads++; } });
    E.forEach((r: any) => { const a = ix[day(r.created_at)]; if (a != null) days[a].emails++; });
    const C = F.filter((r: any) => r.kind === "csat"), rated = F.filter((r: any) => r.rating);
    const q = (k: string) => C.map((r: any) => Number(r.csat && r.csat[k])).filter((n: number) => n >= 1 && n <= 5);
    // early access
    const live = GR.filter((g: any) => !g.revoked_at), byTok: Record<string, any[]> = {};
    live.forEach((g: any) => { if (g.invite_token) (byTok[g.invite_token] = byTok[g.invite_token] || []).push(g); });
    const invState = (r: any) => r.revoked_at ? "turned off" : (byTok[r.token] || []).length ? "accepted" : Date.parse(r.expires_at) < Date.now() ? "expired" : r.sent_at ? "sent" : "link made";
    // game totals from opt-in snapshots
    const sums = SN.map((p: any) => farmSum(p.snap)), farmPlayers = sums.filter((x) => x.farms > 0);
    const beanCount: Record<string, number> = {}, partnerCount: Record<string, number> = {};
    SN.forEach((p: any) => { const fm = p.snap && p.snap.farm; if (!fm) return; Object.values(fm.beans || {}).forEach((bn: any) => { if (bn.cups) beanCount[bn.name] = (beanCount[bn.name] || 0) + bn.cups; }); Object.values(fm.partners || {}).forEach((pt: any) => { partnerCount[pt.name] = (partnerCount[pt.name] || 0) + 1; }); });
    const top = (m: Record<string, number>) => Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n }));
    return j({
      totals: {
        links: T.length, opened: T.filter((r: any) => r.opened_at).length, downloads: T.filter((r: any) => r.downloaded_at).length,
        emails: E.filter((r: any) => !r.unsubscribed_at).length, unsubscribed: E.filter((r: any) => r.unsubscribed_at).length,
        feedback: F.filter((r: any) => r.kind !== "delete").length, csat: C.length, deletes: F.filter((r: any) => r.kind === "delete").length,
        players: pc.count || 0, active7: pa.count || 0, rating: avg(rated.map((r: any) => r.rating)), ease: avg(q("ease")), art: avg(q("art")), realism: avg(q("realism")),
        stars: [1, 2, 3, 4, 5].map((n) => rated.filter((r: any) => r.rating === n).length),
        invites: I.length, invites_sent: I.filter((r: any) => r.sent_at).length, invites_accepted: I.filter((r: any) => (byTok[r.token] || []).length).length,
        devices_unlocked: live.length, early_optins: E.filter((r: any) => r.early_access && !r.unsubscribed_at).length,
        farm_players: farmPlayers.length, farms_partnered: sums.reduce((a, x) => a + x.farms, 0), bean_cups: sums.reduce((a, x) => a + x.bean_cups, 0),
        certs: sums.reduce((a, x) => a + x.certs, 0), cal_best: sums.reduce((a, x) => Math.max(a, x.cal_best), 0), dialed: sums.filter((x) => x.cal_best > 0).length,
      },
      features: FE,
      invites: I.slice(0, 300).map((r: any) => ({ token: r.token, feature: r.feature, email: r.email, at: r.created_at, sent: r.sent_at, expires: r.expires_at, state: invState(r), devices: (byTok[r.token] || []).length, max: r.max_devices })),
      grants: GR.slice(0, 300).map((g: any) => ({ id: g.id, feature: g.feature, pid: g.pid, name: names[g.pid] || null, email: g.email, at: g.granted_at, off: !!g.revoked_at, device: devLabel(g.device) })),
      early: E.filter((r: any) => r.early_access).slice(0, 300).map((r: any) => ({ email: r.email, at: r.created_at, unsub: !!r.unsubscribed_at, pid: r.pid || null })),
      versions: (() => { const m: Record<string, number> = {}; E.filter((r: any) => !r.unsubscribed_at && r.version).forEach((r: any) => { m[r.version] = (m[r.version] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[0] < a[0] ? -1 : 1).map(([k, n]) => ({ k, n })); })(),
      beans: top(beanCount), partners: top(partnerCount),
      recommend: count(C.map((r: any) => r.csat && r.csat.recommend)), who: count(C.map((r: any) => r.csat && r.csat.who)),
      days, countries: count(T.map((r: any) => r.country)), cities: count(T.map((r: any) => [r.city, r.country].filter(Boolean).join(", "))),
      devices: count(T.map((r: any) => devLabel(r.device))), langs: count(T.map((r: any) => r.lang)),
      leads: E.slice(0, 200).map((r: any) => ({ id: r.id, at: r.created_at, email: r.email, source: r.source, version: r.version, unsub: !!r.unsubscribed_at, early: !!r.early_access })),
      downloads: T.slice(0, 100).map((r: any) => ({ at: r.created_at, place: [r.city, r.country].filter(Boolean).join(", "), device: devLabel(r.device), lang: r.lang, state: r.downloaded_at ? "downloaded" : r.opened_at ? "opened" : "link sent" })),
      feedback: F.slice(0, 100).map((r: any) => ({ at: r.created_at, kind: r.kind, rating: r.rating, message: r.message, email: r.email, version: r.version, csat: r.csat, device: r.device ? devLabel(r.device) : "" })),
    });
  } catch (err: any) { return j({ error: String(err?.message || err).slice(0, 300) }, 500); }
});
