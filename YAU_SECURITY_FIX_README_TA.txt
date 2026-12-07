YENGA AREA — PRIVACY-FIRST SECURITY UPDATE
==========================================

இந்த package-ல் உள்ளவை:
1. YengaArea_Privacy_First_All_in_One_Fix.sql
   - ஒரே Supabase migration SQL.
   - Profiles / user_settings privacy, private profile projection,
     post/comment/likes visibility, bilateral block checks,
     storage protection, private songs bucket + signed URL support,
     chat moderation text redaction, admin appeal authorization,
     download authorization, missing fav_users/post_shares features,
     account deletion storage cleanup queue, signup DOB/Terms checks, server-only notification issuance, six-month audit retention schedule.

2. dashboard.html / dashboad.html
   - Public profile reads இப்போது profiles_public view வழியாக.
   - Private settings direct reads நீக்கப்பட்டு get_profile_privacy RPC.
   - Follow requests direct follows INSERT அல்ல; follow_toggle RPC.
   - Share counts sharer IDs வெளியிடாமல் get_share_stats RPC.
   - Like/comment/message notifications server-side validated RPC வழியாக மட்டுமே.
   - Posts/comments/messages-ல் client backdating மற்றும் forged moderation flags தடுக்கப்படும்;
     comments/likes/replies parent visibility-ஐ server-side சரிபார்க்கும்.

3. admin.html / yau-songs.js
   - Songs bucket private ஆன பிறகு audio_path மூலம் 1-hour signed URL.
   - Admin personal/private songs browsing நீக்கப்பட்டது; pending/rejected/approved review மட்டும்.

4. privacy.html
   - Private chat automated safety-filter processing மற்றும் alert text retention பற்றிய தெளிவான disclosure.

மிக முக்கியமான செயல்முறை:
A. முதலில் Supabase project backup எடுக்கவும்.
B. Supabase SQL Editor-ல் YengaArea_Privacy_First_All_in_One_Fix.sql முழுவதையும் ஒரே முறையாக Run செய்யவும்.
C. SQL வெற்றிகரமாக முடிந்த பிறகு dashboard.html, dashboad.html, admin.html,
   yau-songs.js, privacy.html ஆகிய updated files-ஐ உங்கள் GitHub Pages repository-ல் மாற்றவும்.
D. Native Android APK-க்கு புதிய web assets சேர்த்து மீண்டும் build/sign செய்யவும்.
E. Account deletion மற்றும் media cleanup-க்காக storage_trash queue-ஐ process செய்யும்
   உங்கள் purge_storage Edge Function / schedule இயங்குகிறதா உறுதிசெய்யவும்.
F. pg_cron enabled இருந்தால் SQL தினமும் 03:17 UTC-க்கு ஆறு மாதத்தைத் தாண்டிய
   report/moderation/admin audit records-ஐ நீக்கும் job-ஐ அமைக்கும்.

கவனிக்க:
- SQL எந்த user content row-யையும் migration நேரத்தில் DELETE செய்யாது.
- Account deletion function மட்டும் user தானாக account delete செய்யும்போது active personal
  content-ஐ நீக்கி, Storage files-ஐ storage_trash-ல் queue செய்கிறது.
- SQL தற்போதைய ZIP + வழங்கிய Supabase CSV snapshots-ஐ அடிப்படையாகக் கொண்டது.
- pg_cron இல்லையெனில் six-month audit purge job தானாக அமைக்கப்படாது; அதை enable செய்து schedule செய்ய வேண்டும்.
- SQL-ஐ live Supabase-ல் இயக்கி சோதிக்க முடியவில்லை; அதனால் production-க்கு முன் backup
  மற்றும் staging project-ல் run செய்வது அவசியம்.
- Frontend JavaScript syntax checks செய்யப்பட்டன; SQL-ன் live execution verification
  செய்யப்படவில்லை.
- ZIP-இல் இருந்த பழைய APK rebuild செய்யப்படவில்லை. புதிய HTML/JS-ஐ native APK-ல்
  சேர்க்க signed release workflow மீண்டும் இயக்கப்பட வேண்டும்.

Privacy boundary:
- Private profiles-ல் username/avatar மட்டும் minimal identity ஆகக் காட்டப்படும்;
  bio, area, education, last_seen private/follower rules மற்றும் settings-ஐப் பொறுத்தது.
- Email, mobile, date of birth, gender போன்றவை profiles_public view-ல் இல்லை.
- Admin-க்கு private profile media அல்லது personal songs-க்கு blanket access வழங்கப்படவில்லை.
- Automated moderation private message text-ஐ process செய்யலாம்; admin_alerts மற்றும்
  moderation snippets-ல் message text சேமிக்கப்படாது.
- SQL keyword/rule-based moderation எல்லா மனித நடத்தை மீறல்களையும் கண்டறியும் என்று
  உத்தரவாதம் அளிக்காது. Reports, admin review, rate limits மற்றும் periodic audits தொடர வேண்டும்.
