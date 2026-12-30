# فرع النشر الخاص

فرع `private-deploy` هو فرع الإنتاج لمشروع Cloudflare Pages الخاص (`egx-intelligence-private`).

- يحتوي على `_worker.js` (قفل كلمة سر على الحافة).
- `main` والموقع العام على GitHub Pages مش بيتأثروا بأي تغيير هنا.
- الأسرار (`PRIVATE_SITE_PASSWORD`, `PRIVATE_SITE_SIGNING_KEY`) بتتحط في Cloudflare فقط، مش في الريبو.
