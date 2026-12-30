# مراجعة حقوق مصادر بيانات الأسعار — البورصة المصرية (EGX)

- التاريخ: 30-12-2026
- الحالة: مسودة أولى — **لا يوجد أي موصل بيانات مبني أو مفعّل بناءً على هذا الملف**
- الغرض: تحديد هل يوجد مصدر يسمح صراحةً بالجمع والتخزين والمعالجة وإعادة العرض قبل بناء أي موصل للنسخة الخاصة.

## جدول المقارنة

| المصدر | الشروط بالنص | جمع | تخزين | معالجة | عرض | تغطية EGX | التأخير | حدود مجانية | الحكم |
|---|---|---|---|---|---|---|---|---|---|
| TradingView | ممنوع بقرار مالك المنصة (30-12-2026): «لا تستخدم بيانات TradingView لتغذية محرك التحليل الآلي دون تصريح صريح» | لا | لا | لا | لا | تغطية جيدة | غير مطبق | — | ممنوع |
| Alpha Vantage | «grants the right to install, use, access, display and run the software ... that you own or control, for personal, non-commercial use» | غير محدد | غير مذكور | غير مذكور | لا، لأي شخص آخر | غير مؤكدة | غير مؤكد | حد طلبات | غير مسموح |
| Twelve Data | «Access, receive, process, and store Data solely for Internal Use ... not for redistribution or external commercial purposes» + منع «Store or cache Data beyond permitted timeframes» | نعم | نعم بحدود | نعم | فقط «Authorized Users» | غير مؤكدة | غير مؤكد | باقة مجانية محدودة | الباقة المدفوعة وحدها لا تثبت حق العرض الخارجي؛ إعادة التوزيع تتطلب اتفاقًا منفصلًا، والتوزيع الخارجي لبيانات نهاية اليوم يتطلب إضافة مخصصة، وبيانات الأسعار التجارية خارج الولايات المتحدة تحتاج موافقة إضافية |
| Financial Modeling Prep | يمنع «publish, display or otherwise make available ... FMP Data ... to any other person or entity» و«create derivative works» | لا | لا | لا | لا | غير مؤكدة | غير مؤكد | — | غير مسموح |
| البورصة المصرية (EGX) | صفحة ترخيص المؤشرات: «كافة المؤشرات ... علامة تجارية مسجلة للبورصة المصرية، ولا يسمح باستخدام أى مؤشر لإصدار مشتقات أو أي أدوات مالية أخرى إلا بعد الحصول على ترخيص خاص» | يحتاج ترخيص | يحتاج ترخيص | يحتاج ترخيص | يحتاج ترخيص | كاملة | حسب المصدر | غير معروف | يحتاج مراسلة info@egx.com.eg |

## ما لم يُتحقق منه بعد

- موقع EGX القديم (egx.com.eg) يرجع timeout من شبكتنا؛ لم تُقرأ شروط استخدام بياناته الكاملة.
- لم يُتحقق من تغطية EGX لدى أي مزود يمنح حق إعادة التوزيع.

## الخلاصة

من المصادر المجانية المفحوصة، لا يوجد مصدر يسمح صراحةً بالجمع والتخزين والمعالجة وإعادة العرض لشخص آخر. النسخة الخاصة تبقى على الأرشيف بتاريخه حتى يُعتمد مصدر مرخّص.

## المصادر المقروءة

- https://www.alphavantage.co/terms_of_service/
- https://twelvedata.com/terms
- https://site.financialmodelingprep.com/terms-of-service
- https://beta.egx.com.eg/ar/market/indices/license
## تحديث 30-12-2026 — البورصة المصرية (EGX): تمت قراءة الشروط

المصدر: https://www.egx.com.eg/en/Disclamer.aspx (Disclaimer)

النص: «you are permitted to view and print one copy of the contents for your personal, noncommercial use. You cannot copy, store, either in hardcopy or in an electronic retrieval system, transmit, transfer, perform, broadcast, publish, reproduce, create a derivative work from, display, distribute ... to any third person ... without the prior written permission of EGX. Requests for such permission ... should be sent to: info@egx.com.eg»

القراءة: لا يسمح بالتخزين ولا بإعادة العرض لأي شخص آخر من غير إذن كتابي مسبق. المسموح فقط هو العرض والطباعة لنسخة واحدة للاستخدام الشخصي غير التجاري.

الخلاصة: أي موصل لبيانات EGX — حتى على نسخة محمية بكلمة سر — محتاج إذن كتابي من info@egx.com.eg أولًا. لم نجد بين المصادر التي راجعناها مصدرًا يسمح صراحةً بالجمع والتخزين والمعالجة وإعادة العرض معًا من غير ترخيص. النسخة الخاصة تفضل على الأرشيف بتاريخه.
