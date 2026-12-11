# Class portal: setup (about 10 minutes)

Files
- index.html    Student page (Live + Playback)
- teacher.html  Teacher panel (sign in, Zoom link, videos, notice)
- portal.js     Your Supabase keys + shared helpers
- setup.sql     Database, security rules, single-admin lock

## Steps
1. (Already done) Supabase project `class-portal` created and setup.sql applied.
2. (Already done) Keys are filled in portal.js.
3. Authentication > URL Configuration:
   - Site URL: https://dr3amy.creepers.pro
   - Redirect URLs: https://dr3amy.creepers.pro/** and https://drk.qzz.io/**
4. (Already done) Never put the service_role key in these files.
5. Upload all four web files to the same folder on both domains.
6. Open /teacher.html, tap "First time? Create account", use dr3amy@d4rkz.qzz.io,
   confirm the email, then sign in. That locks the admin slot: no one else can ever register.
7. Optional: in portal.js set ALLOW_LOCALHOST to false.

## What is enforced where
- Single admin + write access: enforced by the database (trigger + row level security). Real security.
- Allowed domains: portal.js stops the pages from rendering on other hosts, and Supabase only
  redirects auth emails to the URLs from step 3. The domain check in the page itself is a courtesy,
  since anyone can copy HTML to another host. The database rules are what protect your data.
- Students need no login, so the Zoom link is readable by anyone who opens the student page.
  Use a Zoom passcode / waiting room for sensitive classes.

## Video links
YouTube, Vimeo, Google Drive (share link), or a direct .mp4 all embed. Zoom cloud-recording
share links usually refuse to embed; upload the recording to YouTube (unlisted) or Drive and paste that.
