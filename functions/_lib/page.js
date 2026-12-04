// Fills the saved portal content into the three public pages before they leave the server, so a
// first-time visitor never sees the built-in text and the page needs no /api/content request.
// Used only by functions/index.js, about.js and contribute.js: images, scripts and styles never
// run a function, so they stay free static files.
//
// 1. Puts the saved content in <script type="application/json" id="dalwadi-content"> right after
//    <meta charset>. The head script reads it for the font and the pillar names before first
//    paint; live.ts reads it to fill the rest of the page without a request.
// 2. Writes the saved plain text into the HTML (pillar names, titles and link labels, the
//    announcement bar, data-c text, links, logo, copyright year), so it is right even before
//    any script runs. Rich text (bodies, About sections, team) stays with live.ts, which
//    sanitizes it. Same matching as live.ts: a column's saved pillar by key, then by position.
//
// If reading the content fails, the built page goes out unchanged and loads it itself as before.
import { getContent } from "./kv.js";

const okHref = (h) => /^(https?:|mailto:|\/(?!\/))/i.test(String(h || ""));
const get = (obj, path) => String(path || "").split(".").reduce((o, k) => (o == null ? o : o[k]), obj);

// JSON inside a script tag: escape everything that could end the tag or break the parse.
function scriptJson(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

// A handler that can never break the page: an error skips that one element.
const safe = (fn) => ({ element(el) { try { fn(el); } catch { /* keep the built element */ } } });

export async function servePage(context) {
  const { request, env } = context;
  if (request.method !== "GET") return context.next();

  // Always ask for the full built page. A 304 would leave the browser on a copy with older content.
  const req = new Request(request);
  req.headers.delete("If-None-Match");
  req.headers.delete("If-Modified-Since");
  const res = await context.next(req);
  if (res.status !== 200 || !(res.headers.get("Content-Type") || "").includes("text/html")) return res;

  let data;
  try { data = await getContent(env); } catch { return res; }
  if (!data || typeof data !== "object") return res;

  const settings = data.settings && typeof data.settings === "object" ? data.settings : {};
  const pillars = Array.isArray(data.pillars) ? data.pillars : null;
  const byKey = {};
  if (pillars) pillars.forEach((p) => { if (p && p.key) byKey[p.key] = p; });
  const logo = typeof settings.logo === "string" && settings.logo ? settings.logo : "";
  const json = scriptJson(data);
  let injected = false;
  let cur = null; // saved pillar for the column being streamed

  const out = new HTMLRewriter()
    .on("meta[charset]", safe((el) => {
      if (injected) return;
      el.after(`<script type="application/json" id="dalwadi-content">${json}</script>`, { html: true });
      injected = true;
    }))
    // Pillar columns (home page)
    .on(".tower[data-i]", safe((el) => {
      cur = pillars ? (byKey[el.getAttribute("data-pillar")] || pillars[+el.getAttribute("data-i")] || null) : null;
    }))
    .on(".tower [data-p]", safe((el) => {
      if (!cur) return;
      const key = String(el.getAttribute("data-p") || "").split(".").pop();
      if (key !== "body" && typeof cur[key] === "string") el.setInnerContent(cur[key]);
    }))
    .on(".tower [data-plink]", safe((el) => {
      if (!cur || !Array.isArray(cur.links)) return;
      const parts = String(el.getAttribute("data-plink") || "").split(".");
      const link = cur.links[+parts[1]];
      if (parts[2] === "href") {
        // Like live.ts: drop a button the portal no longer lists or whose address is not allowed.
        if (!link || !okHref(link.href)) el.remove(); else el.setAttribute("href", link.href);
      } else if (link && typeof link.label === "string") el.setInnerContent(link.label);
    }))
    // Announcement bar (home page). Built hidden; shown here only when there is text.
    .on("#announce", safe((el) => {
      const an = settings.announcement;
      const text = an && typeof an.text === "string" ? an.text.trim() : "";
      if (!text) return;
      el.setInnerContent(text);
      const href = an && typeof an.href === "string" ? an.href.trim() : "";
      if (href) el.setAttribute("href", href); else el.removeAttribute("href");
      el.removeAttribute("hidden");
    }))
    // Plain text, links and email addresses marked in the pages
    .on("[data-c]", safe((el) => {
      const path = el.getAttribute("data-c") || "";
      if (path.split(".").pop() === "body") return;
      const v = get(data, path);
      if (typeof v === "string") el.setInnerContent(v);
    }))
    .on("[data-href]", safe((el) => {
      const v = get(data, el.getAttribute("data-href"));
      if (typeof v === "string") el.setAttribute("href", v);
    }))
    .on("[data-mailto]", safe((el) => {
      const v = get(data, el.getAttribute("data-mailto"));
      if (typeof v === "string") el.setAttribute("href", "mailto:" + v);
    }))
    .on(".cr-year", safe((el) => { el.setInnerContent(String(new Date().getUTCFullYear())); }))
    // Logo saved in the portal
    .on(".brandmark", safe((el) => { if (logo) el.setAttribute("src", logo); }))
    .on(".foundation__logo img", safe((el) => { if (logo) el.setAttribute("src", logo); }))
    .on('link[rel="icon"]', safe((el) => { if (logo) el.setAttribute("href", logo); }))
    .transform(res);

  // The page now changes with the saved content, so the built file's ETag no longer describes it.
  const headers = new Headers(out.headers);
  headers.delete("ETag");
  headers.delete("Last-Modified");
  return new Response(out.body, { status: out.status, statusText: out.statusText, headers });
}
