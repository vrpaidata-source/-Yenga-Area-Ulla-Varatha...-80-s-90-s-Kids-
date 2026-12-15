YENGA AREA — SAME-STATE DEFAULT PATCH (SAFETY REVISION)

Files:
- index.html: adds State selection to the existing signup form and sends state + preferred_language as auth metadata.
- dashboard.html: Home Feed defaults to same-state posts; “Explore All States” is available. Existing members without a recorded state remain visible as legacy posts.
- YengaArea-State-Based-Feed.sql: stores private member details and a separate state-only lookup for feed filtering.

SAFETY:
- No BEFORE INSERT trigger blocks auth.users. Google/OAuth and other existing login methods are not forced to provide State or mobile metadata.
- New signup UI validates State; the AFTER INSERT trigger saves details only when both mobile and state metadata are present.
- Mobile is private and NOT OTP-verified. Do not treat it as verified.
- State-only lookup exposes user_id + state to authenticated users; no mobile number is in that table.
- Existing accounts are not automatically assigned a state. Until they choose/update one, their posts remain visible in the legacy portion of the feed.
- Same-state selection is a feed display default, not a privacy boundary. Existing post visibility/RLS policies remain authoritative.

DEPLOYMENT: Not deployed. Run SQL first only after confirming the table names do not conflict with a manually-created table. Then replace index.html and dashboard.html in the GitHub repository. Test using a separate new test account before announcing. Keep a backup of current files.
