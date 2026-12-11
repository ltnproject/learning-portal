/* Shared config + helpers for index.html (student) and teacher.html */
const CONFIG = {
  // Supabase dashboard > Project Settings > API
  SUPABASE_URL: "https://wzkpmaoydcrgbijxnrmd.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6a3BtYW95ZGNyZ2Jpanhucm1kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MzQyMjMsImV4cCI6MjExMjUxMDIyM30.YxQcySlgY4vZiV99FOSjPntOOdikVzrV-7IzAfuLCZE",

  // The one and only admin
  ADMIN_EMAIL: "dr3amy@d4rkz.qzz.io",

  // Pages only render on these hosts (any path)
  ALLOWED_HOSTS: ["dr3amy.creepers.pro", "drk.qzz.io"],
  ALLOW_LOCALHOST: true // set false once you go live
};

const Portal = (() => {
  const host = location.hostname;
  const isLocal = ["localhost", "127.0.0.1", ""].includes(host);
  const hostOk = CONFIG.ALLOWED_HOSTS.includes(host) || (CONFIG.ALLOW_LOCALHOST && isLocal);
  const configured = !CONFIG.SUPABASE_URL.includes("YOUR-") && !CONFIG.SUPABASE_ANON_KEY.includes("YOUR-");

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function safeUrl(u) {
    try {
      const x = new URL(String(u).trim());
      return x.protocol === "https:" || x.protocol === "http:" ? x.href : null;
    } catch { return null; }
  }

  // Turn a pasted link into something embeddable
  function toEmbed(raw) {
    const href = safeUrl(raw);
    if (!href) return null;
    const u = new URL(href);
    const h = u.hostname.replace(/^www\./, "");
    let m;
    const yt = id => ({ kind: "iframe", open: href, src: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) });
    if (h === "youtu.be") { const id = u.pathname.slice(1).split("/")[0]; if (id) return yt(id); }
    if (h.endsWith("youtube.com") || h === "youtube-nocookie.com") {
      const id = u.searchParams.get("v") || ((m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)) && m[1]);
      if (id) return yt(id);
    }
    if (h === "vimeo.com" && (m = u.pathname.match(/^\/(\d+)/)))
      return { kind: "iframe", open: href, src: "https://player.vimeo.com/video/" + m[1] };
    if (h === "drive.google.com" && (m = u.pathname.match(/\/file\/d\/([\w-]+)/)))
      return { kind: "iframe", open: href, src: "https://drive.google.com/file/d/" + m[1] + "/preview" };
    if (/\.(mp4|webm|ogg|mov)$/i.test(u.pathname)) return { kind: "video", open: href, src: href };
    return { kind: "iframe", open: href, src: href };
  }

  function playerHtml(raw) {
    const e = toEmbed(raw);
    if (!e) return '<p class="muted">This video link isn’t valid.</p>';
    const media = e.kind === "video"
      ? `<video controls playsinline preload="metadata" src="${esc(e.src)}"></video>`
      : `<iframe src="${esc(e.src)}" title="Video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    return `<div class="frame">${media}</div><p class="alt"><a href="${esc(e.open)}" target="_blank" rel="noopener noreferrer">Video not loading? Open it in a new tab</a></p>`;
  }

  function guard() {
    if (hostOk) return true;
    document.body.innerHTML = '<main style="font:16px system-ui;padding:48px 24px;max-width:480px;margin:auto"><h1 style="font-size:22px">This page isn’t available here</h1><p>Open it from an authorized address.</p></main>';
    return false;
  }

  const client = () => window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

  return { esc, safeUrl, toEmbed, playerHtml, guard, client, configured, CONFIG };
})();
