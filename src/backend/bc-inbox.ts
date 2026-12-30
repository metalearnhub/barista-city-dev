// Barista City in-app inbox: notifications and messages Dijae sends from the CRM (crm-leads) to a device. Game build 98+ (Dev first).
// Actions: inbox (list this device's items from the last 60 days, marks new ones seen), inbox_read (mark items read),
// updates (update notes for this build: live ones for everyone, test ones only for Dijae's test devices; no player id needed).
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://apps.dijaedadula.com", "https://metalearnhub.github.io"];
const cors = (req: Request) => { const o = req.headers.get("origin") || ""; return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Vary": "Origin" }; };
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const PID = /^[a-z0-9-]{16,40}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "POST only" }, 405);
  let b: any; try { b = await req.json(); } catch { return json(req, { error: "bad json" }, 400); }
  const pid = typeof b.pid === "string" ? b.pid.slice(0, 40) : "";
  if (b.action === "updates") {
    try {
      const build = Math.max(0, Math.min(1e6, Number(b.build) || 0));
      let test = false;
      if (PID.test(pid)) { const { data: c } = await db.from("bc_push_config").select("v").eq("k", "crm_test").maybeSingle(); test = !!(c && c.v && Array.isArray(c.v.pids) && c.v.pids.includes(pid)); }
      const { data, error } = await db.from("bc_updates").select("id,kind,title,ver,intro,items,min_build,status,published_at,created_at").in("status", test ? ["live", "test"] : ["live"]).lte("min_build", build).order("id", { ascending: false }).limit(20);
      if (error) throw error;
      return json(req, { status: "ok", updates: (data || []).map((u: any) => ({ ...u, at: u.published_at || u.created_at, test: u.status === "test" })) });
    } catch (e) { console.error(e); return json(req, { error: "Something went wrong." }, 500); }
  }
  if (!PID.test(pid)) return json(req, { error: "bad id" }, 400);
  try {
    if (b.action === "inbox_read") {
      const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 100);
      if (ids.length) await db.from("bc_inbox").update({ read_at: new Date().toISOString() }).eq("pid", pid).in("id", ids).is("read_at", null);
      return json(req, { status: "ok" });
    }
    if (b.action === "inbox") {
      const since = new Date(Date.now() - 60 * 864e5).toISOString();
      const { data, error } = await db.from("bc_inbox").select("id,kind,title,body,link,created_at,seen_at,read_at").eq("pid", pid).gt("created_at", since).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      const fresh = (data || []).filter((r: any) => !r.seen_at).map((r: any) => r.id);
      if (fresh.length) await db.from("bc_inbox").update({ seen_at: new Date().toISOString() }).in("id", fresh);
      return json(req, { status: "ok", items: data || [] });
    }
    return json(req, { error: "unknown action" }, 400);
  } catch (e) { console.error(e); return json(req, { error: "Something went wrong." }, 500); }
});
