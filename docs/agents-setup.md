# إعداد أدوات الوكلاء: Codex · Copilot · Bruin

هذا الملف للخطوات التي يعملها المالك بنفسه. الملفات في المستودع (`AGENTS.md`،
`.github/copilot-instructions.md`، `bruin/`، وهذا الملف) **بتجهّز** الريبو فقط: هي ما تقرأه الأدوات،
لكنها لا تربط أي أداة، ولا تفتح أي صلاحية، ولا تشغّل أي شيء. الربط كله من حساب المالك.

**الحالة الآن (2026-01-01):** لم تُربط أي أداة. لا Codex ولا Copilot ولا Bruin على حساب المالك،
ومفيش اشتراك مدفوع، ومفيش أسرار في الريبو.

| الأداة | اللي المستودع بيجهّزه | اللي المالك بيعمله | مدفوع؟ |
|---|---|---|---|
| OpenAI Codex | `AGENTS.md` في الجذر | حساب ChatGPT + تثبيت + ربط GitHub | مجاني بحدود، والاستخدام الجدي مدفوع |
| GitHub Copilot | `.github/copilot-instructions.md` | اشتراك مدفوع + تفعيل الـcloud agent | مدفوع (مفيش coding agent في الخطة المجانية) |
| Bruin | `bruin/pipeline.yml` + assets + workflow يدوي | تثبيت الـCLI + اتصال DuckDB محلي | الـCLI مجاني ومفتوح المصدر |

---

## ١. OpenAI Codex

### إيه اللي بيدخل الريبو منه
`AGENTS.md` في الجذر. Codex بيقراه تلقائيًا في أي مهمة على الريبو، محليًا أو في السحابة. مش محتاج
تثبيت ولا ربط عشان الملف ده يشتغل.

### خطوات المالك

1. **حساب ChatGPT.** Codex بيشتغل بتسجيل دخول ChatGPT، مش لازم مفتاح API للسحابة.
   - الخطة المجانية ($0) بتدي استخدام محدود في المهام السريعة، وبتخضع للتدرّج في الإتاحة.
   - **Plus ($20/شهر)** هي أول خطة فيها Codex على الويب وCLI وIDE وiOS.
   - **Pro** من $100/شهر لاستخدام أكتر.
   - **مفتاح API** بديل: بيتحاسب على التوكِنز، ومفيهوش ميزات السحابة (مراجعة الكود، Slack).
   - المصدر: <https://developers.openai.com/codex/pricing>
2. **تثبيت الـCLI** (macOS/Linux):
   ```sh
   curl -fsSL https://chatgpt.com/codex/install.sh | sh
   ```
   فيه كذلك `npm` وHomebrew. المصدر: <https://developers.openai.com/codex/cli>
3. **تسجيل الدخول:** شغّل `codex` واختار تسجيل الدخول بحساب ChatGPT.
4. **ربط GitHub (لو عايز Codex يفتح PR بنفسه):** في ChatGPT افتح **Settings → Codex Cloud →
   Environments → Create environment**، واختار **Connect GitHub** لما يطلبه، وادّي صلاحية على ريبو
   `egx-intelligence` بس. بعدها أي مهمة سحابية بتشتغل في مساحة خاصة وبعدها تقدر تطلب منها تفتح PR.
   المصدر: <https://learn.chatgpt.com/docs/cloud>
5. **قاعدة إلزامية في كل مهمة سحابية:** اكتب في الطلب نفسه «افتح PR بس، ما تدمجش، وما تنشرش».
   الـ`AGENTS.md` بيقولها، لكن الطلب الصريح بيقفل الباب.

**اللي بيدفع:** الخطة المدفوعة أو استهلاك الـAPI. **اللي مجاني:** الـCLI نفسه مفتوح المصدر، والملف
`AGENTS.md` مجاني بالكامل.

**نقطة مهمة:** Codex مش «قائد» لباقي الأدوات. مفيش آلية في ChatGPT تخليه يوزّع مهام على Copilot أو
Bruin. كل أداة بتتشغّل من مكانها.

---

## ٢. GitHub Copilot coding agent (الاسم الحالي: Copilot cloud agent)

### إيه اللي بيدخل الريبو منه
`.github/copilot-instructions.md`. Copilot بيقراه في الشات والـagent وفي مراجعة الـPR.

### خطوات المالك

1. **اشتراك مدفوع.** الـcloud agent متاح لكل خطط Copilot المدفوعة، ومش موجود في الخطة المجانية.
   - Pro: **$10/شهر** — ودي أقل خطة فيها «اسند شغل لـCopilot وهو يفتح PR».
   - Pro+: $39/شهر · Business: $19/مقعد/شهر · Enterprise: $39/مقعد/شهر.
   - المصدر: <https://github.com/features/copilot/plans> و
     <https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies>
2. **تفعيل الـagent على الريبو:** الصورة الشخصية → **Copilot settings** → **Cloud agent** →
   **Repository access** → **Only selected repositories** → اختار `egx-intelligence`.
   (الافتراضي مفعّل على كل الريبوهات الشخصية، فممكن تسيبه زي ما هو.)
3. **الاستخدام:** افتح Issue فيها المطلوب، وفي خانة Assignees اختار **Copilot**. هو بيفتح draft PR
   وبيرشحك للمراجعة. الاستخدام بيستهلك GitHub Actions minutes وAI credits من خطتك.
4. **قاعدة إلزامية:** ما تديلوش صلاحية الدمج. أي PR بيفتحه بيتدمج بإيدك أو ما بيتدمجش.

**اللي بيدفع:** الاشتراك + استهلاك الـActions والـcredits فوق الحد. **اللي مجاني:** مفيش — الـagent
نفسه مش في الخطة المجانية.

**بديل مجاني لو مش عايز تدفع:** ملف التعليمات شغّال مع Copilot في الـIDE كمان، لكن الـcloud agent
(اللي يفتح PR لوحده) هو المدفوع.

---

## ٣. Bruin

### إيه اللي بيدخل الريبو منه
- `bruin/pipeline.yml` — اسم البايبلاين والاتصال الافتراضي.
- `bruin/assets/governance/source_permission_matrix.sql` — asset واحد بيقرا
  `data/reference/source-permissions.json` وبيطلع جدول قرارات المصادر.
- `bruin/.bruin.yml.example` — مثال الاتصال، بيتنسخ على جهازك مش على الريبو.
- `.github/workflows/bruin.yml` — تشغيل يدوي بس (`workflow_dispatch`)، بيتحقق من صحة البايبلاين.

**البايبلاين ده حوكمة بس.** ما بيمسّش أسعار ولا أحجام تداول ولا مؤشرات. أي asset بيقرا بيانات سوق
لازم يعدي بوابة الحقوق الأول.

### خطوات المالك

1. **تثبيت الـCLI** (مجاني، Apache-2.0):
   ```sh
   curl -LsSf https://getbruin.com/install/cli | sh
   export PATH="$HOME/.local/bin:$PATH"
   bruin --version
   ```
   المصدر: <https://getbruin.com/docs/bruin/getting-started/introduction/installation.html>
2. **اتصال DuckDB محلي** (مفيش قاعدة بيانات في الريبو، ومفيش سرّ):
   ```sh
   export BRUIN_DUCKDB_PATH="$HOME/.bruin/egx-intelligence.duckdb"
   cp bruin/.bruin.yml.example .bruin.yml      # .bruin.yml متجاهَل في .gitignore
   ```
   الملف فيه مسار بس، مش سرّ. لو مش عايز `~/.bruin` خالص، غيّر المسار لأي مكان عندك.
3. **التحقق والتشغيل** من جذر الريبو:
   ```sh
   bruin validate --fast bruin/     # فحص التعريفات وSQL من غير تنفيذ
   bruin run bruin/pipeline.yml     # بينفّذ الـasset على DuckDB المحلي
   bruin query --connection egx-local \
     --query "SELECT source_id, approved_uses FROM governance.source_permission_matrix"
   ```
   لو `bruin run` اشتغل، النتيجة 19 صف، كلهم `approved_uses = 0` — وده الصح دلوقتي، لأن مفيش مصدر
   معتمد في السجل.
4. **الـworkflow:** من تبويب Actions اختار **Bruin pipeline validation** → **Run workflow**.
   مفيش جدولة ومفيش تشغيل على push، ومفيش أسرار جواه. لو حبيت تشغّله على جدول، ده قرار منفصل
   ومحتاج موافقتك، وكذلك أي تشغيل بيحتاج اتصال قاعدة بيانات في CI (سرّ) — مش مضاف دلوقتي.

**اللي بيدفع:** مفيش. **اللي اختياري ومدفوع:** Bruin Cloud. مش مستخدم هنا ومش مطلوب.

---

## ملاحظات أمان للثلاث أدوات

- أي أداة بتاخد صلاحية على الريبو لازم تكون **read/write على الفروع بس، مش على `main`**. حماية
  الفرع الرئيسي (Branch protection) على `main` هي خط الدفاع الحقيقي، مش التعليمات لوحدها.
- ما تحطش أي توكن في ملف في الريبو. لو أداة طلبت توكن، خليه في إعدادات حسابها أو في Secrets.
- الأدوات دي بتقرا `AGENTS.md` و`copilot-instructions.md` كتعليمات، لكن التعليمات مش حاجز أمان:
  الحاجز هو فرع محمي + مراجعة بشرية + عدم دمج.

## اللي المستودع ما بيعملهوش

- ما بيربطش أي أداة تلقائيًا.
- ما بيديش أي أداة صلاحية دفع أو نشر.
- ما بيفعّلش أي جدولة.
- ما بيشغّلش أي شيء على الموقع العام أو الـWorker.
