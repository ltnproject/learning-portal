/* Shared config + helpers for index.html (student) and teacher.html */
const CONFIG = {
  // Supabase dashboard > Project Settings > API (public anon key only, never the service_role key)
  SUPABASE_URL: "https://wzkpmaoydcrgbijxnrmd.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6a3BtYW95ZGNyZ2Jpanhucm1kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MzQyMjMsImV4cCI6MjExMjUxMDIyM30.YxQcySlgY4vZiV99FOSjPntOOdikVzrV-7IzAfuLCZE",

  // Website pages only render on these hosts (any path). The native apps are always allowed.
  ALLOWED_HOSTS: ["dr3amy.creepers.pro", "drk.qzz.io"],
  ALLOW_LOCALHOST: true, // set false once you go live

  // The one account allowed to sign up and use teacher.html.
  // Must match the email in supabase/setup.sql (gate_signup / register_admin).
  ADMIN_EMAIL: "dr3amy@d4rkz.qzz.io",

  // Must match DOMAIN in supabase/functions/manage-students/index.ts
  STUDENT_EMAIL_DOMAIN: "students.classportal.test",

  // Zoom Meeting SDK for Web version used for in-app joining on desktop
  ZOOM_SDK_VERSION: "6.10.5"
};

const Portal = (() => {
  const host = location.hostname;
  const ua = navigator.userAgent || "";
  const isLocal = ["localhost", "127.0.0.1", ""].includes(host);
  const isElectron = /Electron/i.test(ua);
  const isNative = isElectron || !!window.Capacitor || location.protocol === "capacitor:" || location.protocol === "file:";
  const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const hostOk = isNative || CONFIG.ALLOWED_HOSTS.includes(host) || (CONFIG.ALLOW_LOCALHOST && isLocal);
  const configured = !CONFIG.SUPABASE_URL.includes("YOUR-") && !CONFIG.SUPABASE_ANON_KEY.includes("YOUR-");

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function safeUrl(u) {
    try {
      const x = new URL(String(u).trim());
      return x.protocol === "https:" || x.protocol === "http:" ? x.href : null;
    } catch { return null; }
  }

  // "Ali Khan" -> "ali.khan" (same rule as the manage-students edge function)
  const loginName = name => String(name || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "");
  const loginEmail = name => String(name).includes("@") ? String(name).trim() : loginName(name) + "@" + CONFIG.STUDENT_EMAIL_DOMAIN;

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
    document.body.innerHTML = '<main style="font:16px system-ui;padding:48px 24px;max-width:480px;margin:auto;color:#E0EAFF"><h1 style="font-size:22px">This page isn’t available here</h1><p>Open it from an authorized address.</p></main>';
    return false;
  }

  const client = () => window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

  // Call an edge function and turn failures into readable errors
  async function fn(sb, name, body) {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let msg = error.message || "Request failed.";
      try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch {}
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.error);
    return data;
  }

  function registerWorker() {
    if (isNative || !("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  return { esc, safeUrl, toEmbed, playerHtml, guard, client, fn, loginName, loginEmail, registerWorker, configured, isNative, isMobile, CONFIG };
})();
