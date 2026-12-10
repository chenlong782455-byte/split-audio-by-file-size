# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-04 · 不能用循环上限、片数或四舍五入的时间判定导出完成；只有连续覆盖到源录音最后一个采样、每段独立可解码且实测字节不超过本次上限，才发布成品与 ZIP。 — why: 10,000 字节上限下，旧编码器在第 400 段返回成功，实际 ZIP 丢失了演讲结尾；逐段合格不能证明整组完整。 (from run_ad85ab50-164-infra-qa)

## Product decisions
- 2026-12-09 · 多选意向实验只认提示在前台至少一半连续可见一秒的展示；提前点击了解套餐单报，不进合格意向率。 — why: 四周以30次合格展示与10%意向率判断提示，不让后台渲染、早点击或未开售的意向冒充订单。 (from run_b6318d62-b0a-design)
- 2026-12-04 · /pricing/ explains that the charge is plan capacity (one, five, or twenty recordings at one saved byte cap), not a rate per megabyte, minute, or part. Paid cards stay Coming soon until payments are connected. — why: Owner asked to split audio by file size pricing. Free-first launch still forbids checkout. (from run_96609e8c-14d)
- 2026-12-04 · Maker chose build: Fix the home browser splitter's full-recording export (differentiation value/export, diff-1, beat-T2, beat-T4, beat-T15, beat-P5 and tester P1, scoped to the tr — why: QA reproduced a 400-part partial export at a valid 10,000-byte cap; encoder.js exits on a fixed iteration guard and returns the partial array as success. D01, PRD § scope and tool-specs small-attachments already require full coverage and su (from run_ad85ab50-164-infra-qa)
- 2026-12-04 · /pricing/ compares Free, Batch, and Studio side by side with a Monthly/Yearly toggle (yearly shows the monthly equivalent plus the annual charge, about 17% less). Batch is the recommended card. Paid plans stay Coming soo — why: Earlier pricing stacked monthly and yearly as separate cards, so a visitor could not compare today's charge and the period in one look. Free-first launch still forbids checkout until the owner connects payments. (from run_bb0a3f7c-dbc)
- 2026-12-03 · Maker chose build: Fix the four launch blockers on / and deliver the differentiator behaviors the approved plan already specifies (teardown rows T2/T3/T4/T12/T15/T16/P5, done crit — why: All four blocking findings are defects in the built home tool, each reproduced in a fresh page with file/line evidence (public/samples/ missing, Splitter.tsx line 367 printing the raw template, play state never set). The QA agent routes eve (from run_623235e8-0cf-infra-qa)
- 2026-12-03 · 「Try the sample speech」是上线门槛级的产品承诺（done criteria D16/D23、parity T12）：/samples/gettysburg-address.mp3 必须真实存在、为明确公共领域的语音、控件带 data-shipsite-example、署名带 data-shipsite-example-credit，且一键跑出多份按字节核验的成品。任何重设计或修复都不得删掉或降级这条一键路径。 — why: run_623235e8-0cf QA 因 /samples/gettysburg-address.mp3 404、无标记无署名而 blocking；计划明确要求真实获准语音而非复用 SnipSound 授权未核实的演示。 (from run_623235e8-0cf-infra-qa)
- 2026-12-03 · 把估算、演算示例与成品实测分开；只有实际核验的附件才出现合格标记。 — why: 访客要按接收方字节上限交付，圆整大小、估算片数或一组演示数字都不能证明自己这份录音合格。 (from run_6b82b42a-115-design)

## Open issues
_(none yet)_

## Lessons
- 2026-12-10 · Header nav ink #301321 on #301321 in dark scheme comes from the browser painting header.site-header the same colour as its text; force a light bar (#fff9fb) and #301321 ink with color-scheme:light on the header, in recip — why: Live check measured Audio Splitter, Pricing, Contact and Transcript links at 1.00:1 on / in dark scheme. CSS variables alone did not stop the paint. (from run_1b1219b9-d74)
- 2026-12-09 · The skip link must stay on-screen at left 8px and be clipped to 1px until focus. A large negative left (left:-9999px) is measured as a 10000px overflow past the screen edge. — why: QA alignment treats a negative left offset as escaped content on every page at 1440 and 390. (from run_11483c36-3b5)
- 2026-12-06 · 在付费套餐开卖之前，本站无法登记转化实验：平台要求实验盯的数字（价格浏览率、结账率、付费率）先真实存在。开卖前不要自行发起转化类改动；除非站长明说按普通改动直接改。 — why: 2026-12-06 转化轮次中同一登记被拒绝三次（实验 pricing-cta-cleanup，清理定价页四个重复的「即将开放」死按钮），记下原因避免以后重复。 (from dijiang:turn_846ac1093d15437ea1c3)
- 2026-12-06 · The site-level add-page internal-link check reads each page's own copy file (content/*.json), not the rendered page or the page component: a cross-link added only in a components/native/*.tsx file fails add_page_link_mis — why: Turn-3 run_build_check failed add_page_link_missing on /pricing/ although the rendered page and PricingPage.tsx carried the link; adding the sentence to content/pricing.json's FAQ answer (+ schema) made turn-4 run_build_check pass, so the trap cost one of the  (from run_acfc1d87-6f0)
- 2026-12-05 · Aggregate visit count is page_view rows whose id is evt_ plus 16 hex and props.entrance is a real boolean. Entrance is an empty or cross-host referrer and a non-reload navigation; do not keep a tab flag in sessionStorage — why: The brief stayed at 0 while /api/_site/events returned 200, because the custom receiver stored a short row and the old sender kept shipsite_entered in sessionStorage. A preview homepage visit then stored evt_f1533088f6864483 with entrance true and environment  (from run_62101bbc-b8e)
- 2026-12-05 · Conversion brief visits count only shipsite_events rows with id evt_ plus 16 hex, name page_view, and props.entrance as a real boolean. Environment and project_id are written from wrangler vars, never the browser. A cust — why: Preview brief stayed at 0 after a real home page_view because backend/api.mjs wrote id/name/path/props/created_at only. The contract reader ignores those rows. (from run_62101bbc-b8e)
- 2026-12-05 · The ten 592px home hairlines were `.content-sections section` and `section + section` border-top rules in app/globals.css, not recipe-styles or the section elements' computed border on an older build. — why: QA named section#tool and three siblings at 592px. Those rules painted a 1px line on every copy-section. Table and form borders stay. (from run_4adcf999-2e8)
- 2026-12-05 · Visit is page_view with props.entrance true (boolean) on the first view in a tab. task_start, task_complete, and export must be posted to /api/_site/events at encode start, verified publish, and download click. The Worke — why: Preview re-check saw only page_view and tool_job after a visitor split and downloaded, because those four names were never sent. (from run_5250fcc8-027)
