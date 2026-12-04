# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-04 · /pricing/ compares Free, Batch, and Studio side by side with a Monthly/Yearly toggle (yearly shows the monthly equivalent plus the annual charge, about 17% less). Batch is the recommended card. Paid plans stay Coming soo — why: Earlier pricing stacked monthly and yearly as separate cards, so a visitor could not compare today's charge and the period in one look. Free-first launch still forbids checkout until the owner connects payments. (from run_bb0a3f7c-dbc)
- 2026-12-03 · Maker chose build: Fix the four launch blockers on / and deliver the differentiator behaviors the approved plan already specifies (teardown rows T2/T3/T4/T12/T15/T16/P5, done crit — why: All four blocking findings are defects in the built home tool, each reproduced in a fresh page with file/line evidence (public/samples/ missing, Splitter.tsx line 367 printing the raw template, play state never set). The QA agent routes eve (from run_623235e8-0cf-infra-qa)
- 2026-12-03 · 「Try the sample speech」是上线门槛级的产品承诺（done criteria D16/D23、parity T12）：/samples/gettysburg-address.mp3 必须真实存在、为明确公共领域的语音、控件带 data-shipsite-example、署名带 data-shipsite-example-credit，且一键跑出多份按字节核验的成品。任何重设计或修复都不得删掉或降级这条一键路径。 — why: run_623235e8-0cf QA 因 /samples/gettysburg-address.mp3 404、无标记无署名而 blocking；计划明确要求真实获准语音而非复用 SnipSound 授权未核实的演示。 (from run_623235e8-0cf-infra-qa)
- 2026-12-03 · 把估算、演算示例与成品实测分开；只有实际核验的附件才出现合格标记。 — why: 访客要按接收方字节上限交付，圆整大小、估算片数或一组演示数字都不能证明自己这份录音合格。 (from run_6b82b42a-115-design)

## Open issues
_(none yet)_

## Lessons
_(none yet)_
