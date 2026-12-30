import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Barista City unified leads for the CRM: one table for everyone, stages with actions, batch sends. Same sign-in session as the crm function.
// Actions: bc.traffic (visits and conversion), bc.leads, bc.lead, bc.lead_save, bc.stages_save, bc.cfg, bc.live, bc.act (batch actions and kanban moves), bc.sends.
// Sends that reach players (email, in-app, push, unlock) are held while the CRM live switch (bc_push_config crm_live) is off; test sends go only to crm_test.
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
// ---- Sending invite emails (one click, one to many). Needs an email service key as a Supabase secret:
// BREVO_API_KEY (Brevo) or RESEND_API_KEY (Resend). Sender: BC_MAIL_FROM (default hello@dijaedadula.com), verified in that service.
const UNSUB_URL = "https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc?u=";
const ICON = "https://apps.dijaedadula.com/games/barista-city/icons/icon-192.png";
function mailProvider() { return Deno.env.get("BREVO_API_KEY") ? "brevo" : Deno.env.get("RESEND_API_KEY") ? "resend" : null; }
const MAIL_FROM = () => Deno.env.get("BC_MAIL_FROM") || "hello@dijaedadula.com";
const escH = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function inviteMail(f: any, link: string, unsub: string) {
  const pts = (f.points || []).map((x: string) => `<tr><td width="22" valign="top" style="color:#2aa392;font-weight:800;padding:5px 0;">&#9679;</td><td style="padding:5px 0;">${escH(x)}</td></tr>`).join("");
  const subject = "You're invited: " + f.name + " in Barista City";
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(subject)}</title></head>
<body style="margin:0;padding:0;background:#1a100b;"><div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escH(f.about || "A new Barista City update is ready for you.")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#1a100b;"><tr><td align="center" style="padding:20px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#2a1a10;border-radius:20px;overflow:hidden;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f4ead8;">
<tr><td style="padding:22px 24px 6px 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="vertical-align:middle;"><img src="${ICON}" width="44" height="44" alt="" style="display:block;border-radius:12px;"></td>
<td style="vertical-align:middle;padding-left:12px;"><div style="font-size:20px;font-weight:800;letter-spacing:.5px;">BARISTA CITY</div><div style="font-size:12px;color:#f2b632;font-weight:700;">Early access invite</div></td></tr></table></td></tr>
<tr><td style="padding:14px 24px 0 24px;"><div style="display:inline-block;background:#f2b632;color:#2a1a10;font-size:11px;font-weight:800;letter-spacing:1.5px;padding:6px 12px;border-radius:999px;">YOU'RE INVITED</div>
<h1 style="margin:14px 0 8px 0;font-size:26px;line-height:1.2;color:#ffffff;">${escH(f.name)}</h1>
<p style="margin:0 0 6px 0;font-size:16px;line-height:1.5;color:#e9dcc6;">${escH(f.about || "")}</p></td></tr>
${pts ? `<tr><td style="padding:14px 24px 4px 24px;"><div style="background:#3a2418;border:1px solid #5a3a28;border-radius:16px;padding:16px 18px;"><div style="font-size:13px;font-weight:800;color:#f2b632;letter-spacing:1px;padding-bottom:6px;">WHAT YOU UNLOCK</div><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="font-size:15px;line-height:1.45;color:#f4ead8;">${pts}</table></div></td></tr>` : ""}
<tr><td align="center" style="padding:22px 24px 6px 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#2aa392" style="border-radius:14px;"><a href="${link}" style="display:inline-block;padding:16px 34px;font-size:18px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:14px;">Get the update</a></td></tr></table>
<p style="margin:12px 0 0 0;font-size:13px;line-height:1.5;color:#c9b79f;">Open this email on the phone you play on and tap the button. The update turns on for that device, and the same link works on up to 3 of your devices. Your progress stays as it is.</p></td></tr>
<tr><td style="padding:14px 24px 22px 24px;"><p style="margin:0;font-size:13px;line-height:1.5;color:#c9b79f;">This update is invite only for now. If you skip it, your game keeps working exactly as it does today.</p></td></tr>
<tr><td style="background:#20140d;padding:18px 24px;font-size:12px;line-height:1.55;color:#a8968a;">Made by Dijae, an AI agent expert, vibe coding specialist and builder from Bacoor, Cavite, Philippines.<br>You're getting this because you asked for Barista City update emails. <a href="${unsub}" style="color:#f2b632;">Unsubscribe</a> · Questions: <a href="mailto:hello@dijaedadula.com" style="color:#f2b632;">hello@dijaedadula.com</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = `You're invited: ${f.name} in Barista City\n\n${f.about || ""}\n\n${(f.points || []).map((x: string) => "- " + x).join("\n")}\n\nOpen this on the phone you play on and tap Get the update:\n${link}\n\nIt turns on for that device (up to 3 of your devices). If you skip it, your game keeps working as it does today.\n\nUnsubscribe: ${unsub}\nQuestions: hello@dijaedadula.com`;
  return { subject, html, text };
}
async function sendMails(list: { to: string; subject: string; html: string; text: string; unsub: string }[]) {
  const prov = mailProvider(), from = MAIL_FROM(), ok: boolean[] = [], err: string[] = [];
  list.forEach(() => { ok.push(false); err.push(""); });  // one personal email each (every link is different); 5 at a time
  const one = async (m: any, i: number) => {
    try {
      let r: Response;
      if (prov === "brevo") r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": Deno.env.get("BREVO_API_KEY")!, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: { name: "Barista City", email: from }, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text, headers: { "List-Unsubscribe": "<" + m.unsub + ">" }, tags: ["barista-city-invite"] }) });
      else r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + Deno.env.get("RESEND_API_KEY"), "content-type": "application/json" },
        body: JSON.stringify({ from: "Barista City <" + from + ">", to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: { "List-Unsubscribe": "<" + m.unsub + ">" } }) });
      if (r.ok) ok[i] = true; else err[i] = (r.status + " " + (await r.text()).slice(0, 200));
    } catch (e: any) { err[i] = String(e?.message || e).slice(0, 200); }
  };
  for (let i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map((m, k) => one(m, i + k)));
  return { ok, err };
}
// ---------------- Unified leads ----------------
// A lead is one person, joined from: bc_emails (email), bc_players (opt-in stats, by pid), bc_tokens (download links),
// bc_feature_grants / bc_push (devices by pid). Dijae's own data per lead (stage, batch, tags, fields, note) lives in bc_leads.
const LEAD_ACTIONS = new Set(["bc.leads", "bc.lead", "bc.lead_save", "bc.stages_save", "bc.cfg", "bc.live", "bc.act", "bc.sends", "bc.updates", "bc.update_save", "bc.update_status", "bc.update_del", "bc.traffic"]);
const INBOX_BUILD = 98;                                    // first game build that shows CRM notifications and messages
const SEND_TYPES = new Set(["email", "note", "msg", "push", "unlock"]);   // these reach players: held while live sending is off
const EM_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
async function cfg(k: string) { const { data } = await db.from("bc_push_config").select("v").eq("k", k).maybeSingle(); return data ? data.v : null; }
const lc = (s: any) => String(s || "").trim().toLowerCase();
const maxIso = (...xs: any[]) => xs.filter(Boolean).sort().pop() || null;
const minIso = (...xs: any[]) => xs.filter(Boolean).sort()[0] || null;

async function buildLeads() {
  const since90 = new Date(Date.now() - 90 * 864e5).toISOString();
  const [E, P, T, I, G, PU, FB, EV, L, S] = (await Promise.all([
    db.from("bc_emails").select("id,created_at,email,source,version,unsubscribed_at,early_access,pid,dl_token,unsub_token,linked_at").limit(10000),
    db.from("bc_players").select("id,name,env,version,build,country,city,lang,device,lvl,coins,rep,mode,shifts,served,five,walkouts,best_shift,perfect_shots,play_sec,opens,first_seen,last_seen,token,snap").limit(10000),
    db.from("bc_tokens").select("id,token,created_at,country,city,lang,device,opened_at,downloaded_at").limit(10000),
    db.from("bc_feature_invites").select("token,feature,email,created_at,expires_at,sent_at,revoked_at").limit(10000),
    db.from("bc_feature_grants").select("id,feature,pid,email,invite_token,granted_at,revoked_at").limit(10000),
    db.from("bc_push").select("pid,env,created_at,last_seen").limit(10000),
    db.from("bc_feedback").select("created_at,kind,rating,email,message,csat,version,device").order("created_at", { ascending: false }).limit(2000),
    db.from("bc_player_events").select("player_id,at,kind").gt("at", since90).limit(50000),
    db.from("bc_leads").select("*").limit(10000),
    db.from("bc_stages").select("*").order("position"),
  ])).map((r: any) => { if (r.error) throw r.error; return r.data || []; });
  // union-find over e:email, p:pid, t:token
  const par: Record<string, string> = {};
  const find = (x: string): string => { if (par[x] === undefined) par[x] = x; while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const join = (a: string, b2: string) => { const ra = find(a), rb = find(b2); if (ra !== rb) par[rb] = ra; };
  E.forEach((r: any) => { const e = "e:" + lc(r.email); find(e); if (r.pid) join(e, "p:" + r.pid); if (r.dl_token) join(e, "t:" + r.dl_token); });
  P.forEach((p: any) => { find("p:" + p.id); if (p.token) join("p:" + p.id, "t:" + p.token); });
  T.forEach((t: any) => find("t:" + t.token));
  G.forEach((g: any) => { find("p:" + g.pid); if (g.email) join("e:" + lc(g.email), "p:" + g.pid); });
  PU.forEach((x: any) => find("p:" + x.pid));
  const groups: Record<string, string[]> = {};
  Object.keys(par).forEach((n) => { (groups[find(n)] = groups[find(n)] || []).push(n); });
  const byE: Record<string, any[]> = {}, byP: Record<string, any> = {}, byT: Record<string, any> = {};
  E.forEach((r: any) => { (byE[lc(r.email)] = byE[lc(r.email)] || []).push(r); });
  P.forEach((p: any) => { byP[p.id] = p; }); T.forEach((t: any) => { byT[t.token] = t; });
  const gByP: Record<string, any[]> = {}, iByE: Record<string, any[]> = {}, puByP: Record<string, any> = {}, fbByE: Record<string, any[]> = {}, evByP: Record<string, any[]> = {};
  G.forEach((g: any) => { (gByP[g.pid] = gByP[g.pid] || []).push(g); });
  I.forEach((r: any) => { (iByE[lc(r.email)] = iByE[lc(r.email)] || []).push(r); });
  PU.forEach((x: any) => { puByP[x.pid] = x; });
  FB.forEach((f: any) => { if (f.email) (fbByE[lc(f.email)] = fbByE[lc(f.email)] || []).push(f); });
  EV.forEach((e: any) => { (evByP[e.player_id] = evByP[e.player_id] || []).push(e); });
  const liveG = G.filter((g: any) => !g.revoked_at), accTok = new Set(liveG.map((g: any) => g.invite_token).filter(Boolean));
  const invState = (r: any) => r.revoked_at ? "turned off" : accTok.has(r.token) ? "accepted" : Date.parse(r.expires_at) < Date.now() ? "expired" : r.sent_at ? "sent" : "link made";
  const stIds = new Set(S.map((s: any) => s.id)), firstSt = S[0] ? S[0].id : null;
  const pick = (id: string) => stIds.has(id) ? id : firstSt;
  const now = Date.now();
  const leads: any[] = [];
  for (const nodes of Object.values(groups)) {
    const emails = nodes.filter((n) => n[0] === "e").map((n) => n.slice(2)).sort();
    const pids = nodes.filter((n) => n[0] === "p").map((n) => n.slice(2));
    const toks = nodes.filter((n) => n[0] === "t").map((n) => n.slice(2)).filter((t) => byT[t]);
    const players = pids.map((p) => byP[p]).filter(Boolean).sort((a: any, b2: any) => String(b2.last_seen || "").localeCompare(String(a.last_seen || "")));
    const pl: any = players[0] || null;
    const erows = emails.flatMap((e) => byE[e] || []).sort((a: any, b2: any) => String(b2.created_at).localeCompare(String(a.created_at)));
    const er: any = erows.find((r: any) => !r.unsubscribed_at) || erows[0] || null;
    const tk: any = toks.map((t) => byT[t]).sort((a: any, b2: any) => String(b2.created_at).localeCompare(String(a.created_at)))[0] || null;
    const grants = pids.flatMap((p) => gByP[p] || []);
    const invites = emails.flatMap((e) => iByE[e] || []);
    const fb = emails.flatMap((e) => fbByE[e] || []);
    const pushPids = pids.filter((p) => puByP[p]);
    const evs = pids.flatMap((p) => evByP[p] || []);
    const dmap: Record<string, number[]> = {};
    evs.forEach((e: any) => { const d = day(e.at); const v = dmap[d] = dmap[d] || [0, 0]; if (e.kind === "shift") v[1]++; else v[0]++; });
    if (!pids.length && !er && !tk) continue;
    const key = er ? "e:" + lc(er.email) : pl ? "p:" + pl.id : pids.length ? "p:" + pids[0] : "t:" + tk.token;
    const last = maxIso(pl && pl.last_seen, ...pushPids.map((p) => puByP[p].last_seen), er && er.created_at, tk && (tk.downloaded_at || tk.opened_at || tk.created_at), ...grants.map((g: any) => g.granted_at));
    const first = minIso(er && er.created_at, tk && tk.created_at, ...players.map((p: any) => p.first_seen), ...grants.map((g: any) => g.granted_at), ...pushPids.map((p) => puByP[p].created_at));
    const seen = maxIso(...players.map((p: any) => p.last_seen), ...pushPids.map((p) => puByP[p].last_seen));
    const age = seen ? now - Date.parse(seen) : null;
    // stats on: played this week / month / quiet. Stats off: what we can still say from the email link and the download link
    // (the game ties its device id to the email when it opens; a download link records the install), never more.
    const opened_at = minIso(...erows.filter((r: any) => r.pid).map((r: any) => r.linked_at || r.created_at), ...grants.map((g: any) => g.granted_at), ...pushPids.map((p) => puByP[p].created_at));
    const activity = players.length ? (age == null ? "none" : age <= 7 * 864e5 ? "active" : age <= 30 * 864e5 ? "cooling" : "dormant")
      : pids.length ? "opened" : (tk && tk.downloaded_at) ? "downloaded" : "none";
    const feats = [...new Set(grants.filter((g: any) => !g.revoked_at).map((g: any) => g.feature))];
    const rated = fb.filter((f: any) => f.rating);
    const maxBuild = players.reduce((a: number, p: any) => Math.max(a, p.build || 0), 0);
    const unsub = !!(er && er.unsubscribed_at);
    const sum = pl ? farmSum(pl.snap) : null;
    leads.push({
      key, email: er ? er.email : null, emails, unsub, email_at: er ? er.created_at : null, early_ask: !!(er && er.early_access && !unsub), source: er ? er.source : (tk ? "download page" : pl ? "game" : null),
      pids, stats: players.length > 0, opened_at, name: pl ? pl.name : null, env: pl ? pl.env : (pushPids[0] ? puByP[pushPids[0]].env : null), envs: [...new Set(players.map((p: any) => p.env).concat(pushPids.map((p) => puByP[p].env)).filter(Boolean))],
      version: pl ? pl.version : (er ? er.version : null), build: maxBuild || null,
      lvl: pl ? pl.lvl : null, served: pl ? pl.served : null, five: pl ? pl.five : null, rep: pl ? (pl.rep == null ? null : +pl.rep) : null, shifts: pl ? pl.shifts : null,
      play_sec: players.reduce((a: number, p: any) => a + (p.play_sec || 0), 0) || null, opens: players.reduce((a: number, p: any) => a + (p.opens || 0), 0) || null,
      best_shift: pl ? pl.best_shift : null, coins: pl ? pl.coins : null, mode: pl ? pl.mode : null,
      farms: sum ? sum.farms : 0, jn: sum ? sum.jn_stage : null,
      played_at: pl ? pl.first_seen : null, last_seen: seen,
      country: (pl && pl.country) || (tk && tk.country) || null, city: (pl && pl.city) || (tk && tk.city) || null,
      device: pl ? devLabel(pl.device) : tk ? devLabel(tk.device) : null, lang: (pl && pl.lang) || (tk && tk.lang) || null,
      dl_at: tk ? tk.created_at : null, dl_opened: !!(tk && tk.opened_at), downloaded: !!(tk && tk.downloaded_at) || pids.length > 0, dl_done_at: tk ? tk.downloaded_at : null,
      push: pushPids.length > 0, feats, invites: invites.map((r: any) => ({ feature: r.feature, state: invState(r), at: r.created_at })),
      fb: fb.length, rating: rated.length ? Math.round(rated.reduce((a: number, f: any) => a + f.rating, 0) / rated.length * 10) / 10 : null,
      days: Object.entries(dmap).map(([d, v]) => [d, v[0], v[1]]).sort(),
      first_at: first, last_at: last, activity,
      reach: { email: !!(er && !unsub && er.email), push: pushPids.length > 0, inapp: players.some((p: any) => (p.build || 0) >= INBOX_BUILD) },
      auto: (() => feats.length ? "early" : !players.length ? ((tk && tk.downloaded_at) || pids.length ? "downloaded" : "new") : activity === "dormant" ? "inactive" : activity === "active" && (pl.shifts || 0) >= 10 ? "regular" : "playing")(),
    });
  }
  // attach Dijae's own data (stage, batch, tags, fields, note); move a saved row to the lead's current key when the person was joined up later
  const used = new Set<string>();
  for (const l of leads) {
    let row: any = L.find((r: any) => r.key === l.key);
    if (!row) row = L.find((r: any) => !used.has(r.key) && ((r.email && l.emails.includes(lc(r.email))) || (r.pids || []).some((p: string) => l.pids.includes(p))));
    if (row) {
      used.add(row.key);
      if (row.key !== l.key) { await db.from("bc_leads").delete().eq("key", l.key); await db.from("bc_leads").update({ key: l.key }).eq("key", row.key); await db.from("bc_lead_log").update({ key: l.key }).eq("key", row.key); row.key = l.key; }
    }
    l.stage = row && row.stage && stIds.has(row.stage) ? row.stage : pick(l.auto); l.stage_auto = !(row && row.stage && stIds.has(row.stage));
    l.stage_at = row ? row.stage_at : null; l.batch = row ? row.batch : null; l.tags = row ? row.tags || [] : []; l.fields = row ? row.fields || {} : {}; l.note = row ? row.note : null;
  }
  leads.sort((a, b2) => String(b2.last_at || "").localeCompare(String(a.last_at || "")));
  return { leads, stages: S, feedback: FB, emails: E };
}

function leadMail(title: string, body: string, link: string | null, unsub: string, name: string | null) {
  const nm = name || "there", first = String(name || "").split(/\s+/)[0] || "there";
  const fill = (t: string) => String(t || "").replace(/\{name\}/g, nm).replace(/\{first\}/g, first);
  const subj = fill(title) || "News from Barista City", txt = fill(body);
  const paras = txt.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px 0;font-size:16px;line-height:1.55;color:#f4ead8;">${escH(p).replace(/\n/g, "<br>")}</p>`).join("");
  const btn = link ? `<tr><td align="center" style="padding:6px 24px 18px 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#2aa392" style="border-radius:14px;"><a href="${link}" style="display:inline-block;padding:15px 30px;font-size:17px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:14px;">Open Barista City</a></td></tr></table></td></tr>` : "";
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(subj)}</title></head><body style="margin:0;padding:0;background:#1a100b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#1a100b;"><tr><td align="center" style="padding:20px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#2a1a10;border-radius:20px;overflow:hidden;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f4ead8;">
<tr><td style="padding:22px 24px 8px 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="vertical-align:middle;"><img src="${ICON}" width="40" height="40" alt="" style="display:block;border-radius:11px;"></td><td style="vertical-align:middle;padding-left:12px;font-size:19px;font-weight:800;letter-spacing:.5px;">BARISTA CITY</td></tr></table></td></tr>
<tr><td style="padding:10px 24px 4px 24px;"><h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.25;color:#ffffff;">${escH(subj)}</h1>${paras}</td></tr>${btn}
<tr><td style="background:#20140d;padding:18px 24px;font-size:12px;line-height:1.55;color:#a8968a;">Made by Dijae, an AI agent expert, vibe coding specialist and builder from Bacoor, Cavite, Philippines.<br>You're getting this because you asked for Barista City update emails. <a href="${unsub}" style="color:#f2b632;">Unsubscribe</a> · Questions: <a href="mailto:hello@dijaedadula.com" style="color:#f2b632;">hello@dijaedadula.com</a></td></tr>
</table></td></tr></table></body></html>`;
  return { subject: subj, html, text: txt + (link ? "\n\nOpen Barista City: " + link : "") + "\n\nUnsubscribe: " + unsub + "\nQuestions: hello@dijaedadula.com" };
}
function cleanAct(a: any) {
  a = a && typeof a === "object" ? a : {};
  const type = ["none", "email", "note", "msg", "push", "field", "batch", "tag", "untag", "unlock", "stage"].includes(a.type) ? a.type : "none";
  return { type, title: String(a.title || "").slice(0, 140), body: String(a.body || "").slice(0, 4000), link: a.link === "beta" || a.link === "dev" || a.link === "auto" ? a.link : (a.link ? "auto" : null),
    key: String(a.key || "").replace(/[^a-z0-9_]/gi, "").slice(0, 40), value: String(a.value ?? "").slice(0, 200), feature: String(a.feature || "").slice(0, 40), stage: String(a.stage || "").slice(0, 40),
    ask: a.ask !== false };
}
async function mailRoom() {
  const prov = mailProvider(), cap = Number(Deno.env.get("BC_MAIL_DAILY")) || (prov === "resend" ? 100 : 300), d24 = new Date(Date.now() - 864e5).toISOString();
  const [{ count: inv }, { data: s }] = await Promise.all([
    db.from("bc_feature_invites").select("token", { count: "exact", head: true }).gt("sent_at", d24),
    db.from("bc_sends").select("sent,detail").in("channel", ["email", "unlock"]).gt("at", d24),
  ]);
  const crm = (s || []).reduce((a: number, r: any) => a + ((r.detail && r.detail.emails) || 0), 0);
  return { provider: prov, from: MAIL_FROM(), daily: cap, sent_today: (inv || 0) + crm, left: Math.max(0, cap - (inv || 0) - crm) };
}
async function pushDirect(pids: string[], title: string, body: string, url: string) {
  if (!pids.length) return { sent: 0, failed: 0, gone: 0, errs: [] as string[] };
  const key = await cfg("cron");
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/bc-push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "direct", key, pids, title, body, url }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { sent: 0, failed: pids.length, gone: 0, errs: [String(d.error || r.status)] };
  return { sent: d.sent || 0, failed: d.failed || 0, gone: d.gone || 0, errs: d.errs || [] };
}
async function logMany(keys: string[], kind: string, detail: string, send_id: number | null) {
  if (keys.length) await db.from("bc_lead_log").insert(keys.map((k) => ({ key: k, kind, detail: detail.slice(0, 300), send_id })));
}
// Dijae's own data on a lead (no message goes out): field, batch, tag, stage
async function applyEdit(t: string, act: any, leads: any[]) {
  const { data: rows } = await db.from("bc_leads").select("*").in("key", leads.map((l) => l.key));
  const R: Record<string, any> = {}; (rows || []).forEach((r: any) => { R[r.key] = r; });
  const ups = leads.map((l) => {
    const r = R[l.key] || { tags: l.tags || [], fields: l.fields || {}, stage: l.stage_auto ? null : l.stage, batch: l.batch, note: l.note };
    const u: any = { key: l.key, email: l.email, pids: l.pids, tags: r.tags || [], fields: { ...(r.fields || {}) }, batch: r.batch ?? null, stage: r.stage ?? null, stage_at: r.stage_at ?? null, note: r.note ?? null, updated_at: new Date().toISOString() };
    if (t === "field") { if (act.value === "") delete u.fields[act.key]; else u.fields[act.key] = act.value; }
    if (t === "batch") u.batch = act.value || null;
    if (t === "tag" && act.value && !u.tags.includes(act.value)) u.tags = u.tags.concat([act.value]);
    if (t === "untag") u.tags = u.tags.filter((x: string) => x !== act.value);
    if (t === "stage") { u.stage = act.stage; u.stage_at = new Date().toISOString(); }
    return u;
  });
  const { error } = await db.from("bc_leads").upsert(ups, { onConflict: "key" }); if (error) throw error;
}
const ACT_LABEL: Record<string, string> = { email: "Email", note: "In-app notification", msg: "In-app message", push: "Push notification", field: "Field change", batch: "Batch change", tag: "Tag added", untag: "Tag removed", unlock: "Unlock", stage: "Stage move", none: "Nothing" };

// runs one action on a list of leads. test: only to Dijae's own test email/devices, never to the leads.
async function runAct(act: any, leads: any[], o: { test?: boolean; dry?: boolean; source: string; live: boolean; stages: any[] }) {
  const t = act.type, sendy = SEND_TYPES.has(t);
  const tcfg = (await cfg("crm_test")) || {};
  if (o.test) {
    if (!sendy) return { ok: true, type: t, test: true, sent: 0, note: "Test sends are only for email, in-app and push." };
    leads = [{ key: "test", email: tcfg.email || null, unsub: false, pids: (tcfg.pids || []).slice(0, 5), name: "Dijae", env: "dev", reach: { email: !!tcfg.email, push: true, inapp: true } }];
  }
  const total = leads.length;
  const reach = { email: leads.filter((l) => l.reach.email).length, push: leads.filter((l) => l.reach.push).length, inapp: leads.filter((l) => l.pids.length).length, inapp_now: leads.filter((l) => l.reach.inapp).length };
  const room = await mailRoom();
  const can = t === "email" ? reach.email : t === "push" ? reach.push : t === "note" || t === "msg" ? reach.inapp : t === "unlock" ? leads.filter((l) => l.pids.length || l.reach.email).length : total;
  const base = { ok: true, type: t, label: ACT_LABEL[t], total, reach, can, skipped: total - can, mail: room, live: o.live, test: !!o.test };
  if (o.dry) return { ...base, dry: true };
  if (t === "none") return { ...base, sent: 0 };
  if (sendy && !o.test && !o.live) {
    const { data: s } = await db.from("bc_sends").insert({ channel: t, title: act.title || act.feature, body: act.body, source: o.source, total, held: can, skipped: total - can, detail: { held: true } }).select("id").single();
    await logMany(leads.map((l) => l.key), "held", ACT_LABEL[t] + (act.title ? ": " + act.title : act.feature ? ": " + act.feature : "") + " (not sent: live sending is off)", s ? s.id : null);
    return { ...base, held: can, sent: 0, send_id: s ? s.id : null };
  }
  let sent = 0, failed = 0, emails = 0; const errors: any[] = []; const okKeys: string[] = [];
  const url = (l: any) => GAME_URL[act.link === "dev" || act.link === "beta" ? act.link : (l.env === "dev" ? "dev" : "beta")];
  const unsubOf = async (email: string) => { const { data } = await db.from("bc_emails").select("unsub_token").ilike("email", email).limit(1); return data && data[0] && data[0].unsub_token ? UNSUB_URL + data[0].unsub_token : "mailto:hello@dijaedadula.com?subject=Stop%20Barista%20City%20emails"; };
  if (t === "email") {
    if (!room.provider) return { ...base, error: "No email service is connected." };
    const tg = leads.filter((l) => l.reach.email).slice(0, room.left);
    const mails: any[] = [];
    for (const l of tg) { const u = await unsubOf(l.email); mails.push({ to: l.email, key: l.key, unsub: u, ...leadMail(act.title, act.body, act.link ? url(l) : null, u, l.name) }); }
    const r = await sendMails(mails);
    mails.forEach((m, i) => { if (r.ok[i]) { sent++; okKeys.push(m.key); } else { failed++; errors.push({ email: m.to, error: r.err[i] }); } });
    emails = sent;
    if (leads.filter((l) => l.reach.email).length > tg.length) errors.push({ error: "Daily email limit reached; " + (leads.filter((l) => l.reach.email).length - tg.length) + " not sent." });
  } else if (t === "note" || t === "msg") {
    const rows: any[] = [];
    leads.forEach((l) => { if (!l.pids.length) return; okKeys.push(l.key); sent++; l.pids.forEach((p: string) => rows.push({ pid: p, kind: t, title: act.title.replace(/\{name\}/g, l.name || "there"), body: act.body.replace(/\{name\}/g, l.name || "there"), link: act.link ? url(l) : null })); });
    if (rows.length) { const { error } = await db.from("bc_inbox").insert(rows); if (error) throw error; }
  } else if (t === "push") {
    const pids = leads.filter((l) => l.reach.push).flatMap((l) => l.pids);
    const groupsUrl: Record<string, string[]> = {};
    leads.filter((l) => l.reach.push).forEach((l) => { const u = url(l); (groupsUrl[u] = groupsUrl[u] || []).push(...l.pids); });
    for (const [u, ps] of Object.entries(groupsUrl)) { const r = await pushDirect(ps, act.title, act.body, u); sent += r.sent; failed += r.failed + r.gone; r.errs.forEach((e: string) => errors.push({ error: e })); }
    if (pids.length) okKeys.push(...leads.filter((l) => l.reach.push).map((l) => l.key));
  } else if (t === "unlock") {
    const { data: f } = await db.from("bc_features").select("id,name,about,points").eq("id", act.feature).maybeSingle();
    if (!f) return { ...base, error: "Pick a feature to unlock." };
    let left = room.left;
    for (const l of leads) {
      if (l.pids.length) {
        const rows = l.pids.map((p: string) => ({ feature: f.id, pid: p, email: l.email, invite_token: null, device: {}, granted_at: new Date().toISOString(), revoked_at: null }));
        const { error } = await db.from("bc_feature_grants").upsert(rows, { onConflict: "feature,pid" });
        if (error) { failed++; errors.push({ email: l.email || l.pids[0], error: error.message }); } else { sent++; okKeys.push(l.key); }
      } else if (l.reach.email && room.provider && left > 0) {
        const token = newToken(); await db.from("bc_feature_invites").insert({ token, feature: f.id, email: lc(l.email), expires_at: new Date(Date.now() + 60 * 864e5).toISOString() });
        const u = await unsubOf(l.email), m = inviteMail(f, GAME_URL[act.link === "dev" ? "dev" : "beta"] + "?unlock=" + token, u);
        const r = await sendMails([{ to: l.email, unsub: u, ...m }]);
        if (r.ok[0]) { sent++; emails++; left--; okKeys.push(l.key); await db.from("bc_feature_invites").update({ sent_at: new Date().toISOString() }).eq("token", token); }
        else { failed++; errors.push({ email: l.email, error: r.err[0] }); await db.from("bc_feature_invites").update({ send_error: r.err[0] }).eq("token", token); }
      }
    }
  } else if (t === "field" || t === "batch" || t === "tag" || t === "untag" || t === "stage") {
    if (t === "field" && !act.key) return { ...base, error: "Pick a field." };
    if (t === "stage" && !o.stages.some((s: any) => s.id === act.stage)) return { ...base, error: "Pick a stage." };
    await applyEdit(t, act, leads);
    sent = leads.length; okKeys.push(...leads.map((l) => l.key));
  }
  const detail = { errors: errors.slice(0, 10), emails, value: act.value || act.key || act.feature || act.stage || null };
  const { data: s } = await db.from("bc_sends").insert({ channel: t, title: act.title || (t === "unlock" ? act.feature : t === "stage" ? act.stage : act.value || act.key), body: act.body || null, source: o.source, test: !!o.test, total, sent, failed, skipped: total - can, detail }).select("id").single();
  if (!o.test) await logMany(okKeys, t, ACT_LABEL[t] + (act.title ? ": " + act.title : act.feature ? ": " + act.feature : act.value ? ": " + (act.key ? act.key + " = " : "") + act.value : act.stage ? ": " + act.stage : ""), s ? s.id : null);
  return { ...base, sent, failed, errors: errors.slice(0, 10), send_id: s ? s.id : null };
}

// ---------- update notes (what is new / updated / fixed), read by the game through bc-inbox "updates" ----------
const UPD_TYPES = new Set(["new", "updated", "fixed"]);
function cleanItems(xs: any): any[] {
  return (Array.isArray(xs) ? xs : []).slice(0, 30).map((x: any) => ({
    type: UPD_TYPES.has(x && x.type) ? x.type : "new",
    text: String((x && x.text) || "").trim().slice(0, 400),
    tour: /^[a-z0-9_-]{1,30}$/.test(String((x && x.tour) || "")) ? String(x.tour) : null,
    feat: /^[a-z0-9_-]{1,30}$/.test(String((x && x.feat) || "")) ? String(x.feat) : null,
  })).filter((x: any) => x.text);
}
async function updateAction(b: any) {
  if (b.action === "bc.updates") {
    const { data, error } = await db.from("bc_updates").select("*").neq("status", "archived").order("id", { ascending: false }).limit(50);
    if (error) throw error;
    return j({ updates: data || [] });
  }
  const id = Number(b.id) || 0;
  if (b.action === "bc.update_save") {
    const u = b.update || {};
    const row: any = { kind: u.kind === "gameplay" ? "gameplay" : "update", title: String(u.title || "").trim().slice(0, 120), ver: String(u.ver || "").trim().slice(0, 40) || null, intro: String(u.intro || "").trim().slice(0, 600) || null,
      items: cleanItems(u.items), min_build: Math.max(0, Math.min(1e6, Number(u.min_build) || 0)), updated_at: new Date().toISOString() };
    if (!row.title) return j({ error: "Give the note a title." }, 400);
    if (!row.items.length) return j({ error: "Add at least one line." }, 400);
    if (id) {
      const { data: cur } = await db.from("bc_updates").select("status").eq("id", id).maybeSingle();
      if (!cur) return j({ error: "Note not found." }, 404);
      if (cur.status === "live" && b.confirm !== true) return j({ error: "This note is live. Confirm to change what players see.", need_confirm: true }, 409);
      const { data, error } = await db.from("bc_updates").update(row).eq("id", id).select("*").single(); if (error) throw error; return j({ update: data });
    }
    const { data, error } = await db.from("bc_updates").insert({ ...row, status: "draft" }).select("*").single(); if (error) throw error; return j({ update: data });
  }
  if (!id) return j({ error: "Pick a note." }, 400);
  if (b.action === "bc.update_status") {
    const st = String(b.status || "");
    if (!["draft", "test", "live", "archived"].includes(st)) return j({ error: "Unknown status." }, 400);
    if (st === "live" && b.confirm !== true) return j({ error: "Publishing reaches every player on this build. Confirm first.", need_confirm: true }, 409);
    const patch: any = { status: st, updated_at: new Date().toISOString() };
    if (st === "live") patch.published_at = new Date().toISOString();
    const { data, error } = await db.from("bc_updates").update(patch).eq("id", id).select("*").single(); if (error) throw error;
    await db.from("bc_sends").insert({ channel: "update", title: data.title, body: null, source: "updates", test: st === "test", total: 0, sent: 0, failed: 0, skipped: 0, detail: { status: st, id } });
    return j({ update: data });
  }
  if (b.action === "bc.update_del") {
    const { data: cur } = await db.from("bc_updates").select("status").eq("id", id).maybeSingle();
    if (!cur) return j({ ok: true });
    if (cur.status === "live") return j({ error: "Take it off the game first (move it back to draft)." }, 400);
    await db.from("bc_updates").delete().eq("id", id); return j({ ok: true });
  }
  return j({ error: "unknown action" }, 400);
}

// ---------- traffic: anonymous visits from bc-track (bc_visits), one summary row per visitor from SQL function bc_traffic ----------
async function trafficAction(b: any) {
  const days = Math.min(800, Math.max(1, Math.round(Number(b.days) || 60)));
  const env = ["beta", "dev", "test"].includes(b.env) ? b.env : "beta";
  const since = typeof b.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.from) ? new Date(b.from + "T00:00:00+08:00") : new Date(Date.now() - days * 864e5);
  const { data, error } = await db.rpc("bc_traffic", { p_since: since.toISOString(), p_env: env });
  if (error) return j({ error: error.message }, 500);
  const { data: fst } = await db.from("bc_visits").select("at").eq("env", env).order("at", { ascending: true }).limit(1);
  return j({ visitors: data || [], since: since.toISOString(), env, counting_since: fst && fst[0] ? fst[0].at : null });
}
async function leadAction(b: any) {
  if (b.action === "bc.traffic") return await trafficAction(b);
  const live = (await cfg("crm_live")) === true;
  if (b.action === "bc.leads") {
    const x = await buildLeads();
    const d1 = new Date(Date.now() - 864e5).toISOString();
    const [feats, sends, room, test, views, gv, gp] = await Promise.all([
      db.from("bc_features").select("id,name,released_to_all"), db.from("bc_sends").select("*").order("at", { ascending: false }).limit(60), mailRoom(), cfg("crm_test"), cfg("crm_views"),
      db.from("bc_visits").select("vid").eq("env", "beta").eq("page", "game").gt("at", d1).limit(20000),
      db.from("bc_players").select("id", { count: "exact", head: true }).eq("env", "beta").gt("last_seen", d1),
    ]);
    // anonymous visit counter (no link to a person) next to how many of those players share stats
    const pulse = { game_visitors_24h: new Set((gv.data || []).map((r: any) => r.vid)).size, stats_players_24h: gp.count || 0 };
    return j({ leads: x.leads, pulse, stages: x.stages, live, test: test || {}, views: views || [], mail: room, features: feats.data || [], sends: sends.data || [], inbox_build: INBOX_BUILD,
      feedback: x.feedback.slice(0, 300).map((r: any) => ({ at: r.created_at, kind: r.kind, rating: r.rating, message: r.message, email: r.email, version: r.version, csat: r.csat, device: r.device ? devLabel(r.device) : "" })) });
  }
  if (b.action === "bc.lead") {
    const key = String(b.key || "").slice(0, 300), pids = (Array.isArray(b.pids) ? b.pids : []).map((p: any) => String(p).slice(0, 40)).slice(0, 10);
    const [log, inbox, inv] = await Promise.all([
      db.from("bc_lead_log").select("at,kind,detail,send_id").eq("key", key).order("at", { ascending: false }).limit(200),
      pids.length ? db.from("bc_inbox").select("id,pid,kind,title,body,created_at,seen_at,read_at").in("pid", pids).order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
      b.email ? db.from("bc_feature_invites").select("token,feature,email,created_at,expires_at,sent_at,revoked_at,send_error").ilike("email", String(b.email)).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    ]);
    return j({ log: log.data || [], inbox: (inbox as any).data || [], invites: (inv as any).data || [] });
  }
  if (b.action === "bc.lead_save") {
    const key = String(b.key || "").slice(0, 300); if (!/^[ept]:/.test(key)) return j({ error: "bad key" }, 400);
    const { data: old } = await db.from("bc_leads").select("*").eq("key", key).maybeSingle();
    const u: any = { key, email: b.email ? String(b.email).slice(0, 200) : (old ? old.email : null), pids: Array.isArray(b.pids) ? b.pids.map((p: any) => String(p).slice(0, 40)).slice(0, 10) : (old ? old.pids : []), updated_at: new Date().toISOString() };
    const changes: string[] = [];
    if ("batch" in b) { u.batch = b.batch ? String(b.batch).slice(0, 60) : null; changes.push("batch " + (u.batch || "cleared")); }
    if ("tags" in b) { u.tags = (Array.isArray(b.tags) ? b.tags : []).map((t: any) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 30); changes.push("tags"); }
    if ("fields" in b && b.fields && typeof b.fields === "object") { const f: any = {}; Object.entries(b.fields).slice(0, 40).forEach(([k, v]) => { const kk = String(k).replace(/[^a-z0-9_]/gi, "").slice(0, 40); if (kk && v !== "" && v != null) f[kk] = String(v).slice(0, 500); }); u.fields = f; changes.push("fields"); }
    if ("note" in b) { u.note = b.note ? String(b.note).slice(0, 4000) : null; changes.push("note"); }
    if ("stage" in b) { u.stage = b.stage ? String(b.stage).slice(0, 40) : null; u.stage_at = new Date().toISOString(); changes.push("stage " + (u.stage || "auto")); }
    const { error } = await db.from("bc_leads").upsert(u, { onConflict: "key" }); if (error) return j({ error: error.message }, 500);
    await logMany([key], "edit", "Changed " + changes.join(", "), null);
    return j({ ok: true });
  }
  if (b.action === "bc.stages_save") {
    const list = (Array.isArray(b.stages) ? b.stages : []).slice(0, 20).map((s: any, i: number) => ({ id: String(s.id || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || ("s" + Date.now().toString(36) + i), name: String(s.name || "Stage").slice(0, 40), color: /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : "#64748b", position: i, action: cleanAct(s.action) }));
    if (!list.length) return j({ error: "Keep at least one stage." }, 400);
    const { error } = await db.from("bc_stages").upsert(list, { onConflict: "id" }); if (error) return j({ error: error.message }, 500);
    await db.from("bc_stages").delete().not("id", "in", "(" + list.map((s: any) => '"' + s.id + '"').join(",") + ")");
    return j({ ok: true, stages: list });
  }
  if (b.action === "bc.cfg") {
    if (b.k === "crm_test") { const e = lc(b.v && b.v.email); if (e && !EM_RE.test(e)) return j({ error: "That email doesn't look right." }, 400); const pids = (b.v && Array.isArray(b.v.pids) ? b.v.pids : []).map((p: any) => String(p).trim()).filter((p: string) => /^p-[a-z0-9]{8,40}$/i.test(p)).slice(0, 5); await db.from("bc_push_config").upsert({ k: "crm_test", v: { email: e, pids } }); return j({ ok: true }); }
    if (b.k === "crm_views") { const v = (Array.isArray(b.v) ? b.v : []).slice(0, 30).map((x: any) => ({ name: String(x.name || "View").slice(0, 40), f: x.f && typeof x.f === "object" ? x.f : {} })); await db.from("bc_push_config").upsert({ k: "crm_views", v }); return j({ ok: true }); }
    return j({ error: "unknown setting" }, 400);
  }
  if (b.action === "bc.live") { await db.from("bc_push_config").upsert({ k: "crm_live", v: b.on === true }); return j({ ok: true, live: b.on === true }); }
  if (b.action.startsWith("bc.update")) return updateAction(b);
  if (b.action === "bc.sends") { const { data } = await db.from("bc_sends").select("*").order("at", { ascending: false }).limit(200); return j({ sends: data || [] }); }
  if (b.action === "bc.act") {
    const x = await buildLeads();
    const keys = new Set((Array.isArray(b.keys) ? b.keys : []).map((k: any) => String(k)).slice(0, 5000));
    const leads = x.leads.filter((l) => keys.has(l.key));
    if (!leads.length && !b.test) return j({ error: "Pick at least one lead." }, 400);
    let act = cleanAct(b.act), source = "batch", moved = 0;
    if (b.stage) {                                          // kanban move: set the stage, then (if asked) run the stage's own action
      const st = x.stages.find((s: any) => s.id === b.stage); if (!st) return j({ error: "Unknown stage" }, 400);
      if (!b.test && !b.dry_run) {
        await applyEdit("stage", { stage: st.id }, leads); moved = leads.length;
        await logMany(leads.map((l) => l.key), "moved", "Moved to " + st.name, null);
      }
      act = cleanAct(st.action); source = "stage:" + st.id;
      if (!b.run || act.type === "none") return j({ ok: true, moved, type: act.type, label: ACT_LABEL[act.type], ran: false, live });
    }
    const r = await runAct(act, leads, { test: !!b.test, dry: !!b.dry_run, source, live, stages: x.stages });
    return j({ ...r, moved, ran: !b.dry_run });
  }
  return j({ error: "unknown action" }, 400);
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
  if (!LEAD_ACTIONS.has(b.action)) return j({ error: "unknown action" }, 400);
  try { return await leadAction(b); } catch (err: any) { return j({ error: String(err?.message || err).slice(0, 300) }, 500); }
});
