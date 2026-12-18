export const recipeStyles = `html,body{color-scheme:light only;background-color:#efabc2;color:#301321}
header.ss-header,header.ss-header .ss-header-row,header.ss-header nav,header.site-header,header.site-header .bar,header.site-header nav,header.site-header .desk,header.site-header .guides,header.site-header .guides div,header.site-header .phone-menu,header.site-header .header-cta{background-color:#fff9fb;background-image:linear-gradient(#fff9fb,#fff9fb);color:#301321;color-scheme:light only;forced-color-adjust:none}
header.ss-header a,header.ss-header a:link,header.ss-header a:visited,header.ss-header a:hover,header.ss-header a:active,header.ss-header summary,header.ss-header button,header.ss-header span,header.ss-header strong,header.site-header a,header.site-header a:link,header.site-header a:visited,header.site-header a:hover,header.site-header a:active,header.site-header summary,header.site-header button,header.site-header span,header.site-header strong{background-color:#fff9fb;background-image:linear-gradient(#fff9fb,#fff9fb);color:#301321;-webkit-text-fill-color:#301321;color-scheme:light only;forced-color-adjust:none}
footer.site-footer,footer.site-footer .foot,footer.site-footer .foot div,footer.site-footer p{background-color:#301321;color:#fff9fb;color-scheme:light only;forced-color-adjust:none}
footer.site-footer a,footer.site-footer strong{background-color:#301321;color:#fff9fb;-webkit-text-fill-color:#fff9fb;color-scheme:light only}
footer.ss-footer a,footer.ss-footer a:link,footer.ss-footer a:visited,footer.ss-footer a:hover,footer.ss-footer a:active,footer.ss-footer strong,footer.ss-footer span{color:#fff9fb;-webkit-text-fill-color:#fff9fb;background-color:#301321;forced-color-adjust:none}
:root {
  --background: #efabc2;
  --surface: #fff9fb;
  --surface-alt: #f6d3e0;
  --text: #301321;
  --text-muted: #5c3a48;
  --line: #c98aa0;
  --accent: #88143f;
  --accent-ink: #301321;
  --on-accent: #fff9fb;
  --accent-soft: #f0cad9;
  --accent-line: #88143f;
  --secondary: #795263;
  --secondary-ink: #301321;
  --ok: #1d6b3a;
  --ok-ink: #f3fbf6;
  --warn: #8a4b12;
  --bad: #711232;
  --bad-ink: #f8edf1;
  --font: "Public Sans", Arial, sans-serif;
  --display: "Schibsted Grotesk", Arial, sans-serif;
  --container: 1184px;
  --gutter: clamp(16px, 4vw, 32px);
  --space-related: 12px;
  --space-group: 28px;
  --space-section: 64px;
  --radius: 16px;
  --radius-control: 10px;
}
html { scroll-behavior: smooth; color-scheme: light; background: #efabc2; color: #301321; }
	body { margin: 0; background: #efabc2; color: #301321; font: 17px/1.55 var(--font); color-scheme: light; }
/* Dark scheme must not paint the chrome the same colour as its ink (text-invisible).
   The visitor header is header.ss-header. This rule is unlayered and follows the
   layout kit so it wins over header:where(.ss-header) a { color: inherit }. */
header.site-header, header.ss-header, header.site-header .bar, header.site-header nav.desk, header.site-header .guides div, header.site-header .phone-menu { background-color: #fff9fb; color: #301321; color-scheme: light; forced-color-adjust: none; }
header.site-header a, header.site-header a:visited, header.site-header a:hover, header.site-header .brand, header.site-header .desk a, header.site-header .guides summary, header.site-header .header-cta, header.site-header .phone-menu a, header.site-header .menu-btn, header.ss-header a, header.ss-header a:visited, header.ss-header a:hover, header.ss-header summary { color: #301321; -webkit-text-fill-color: #301321; background-color: #fff9fb; background-image: linear-gradient(#fff9fb, #fff9fb); }
footer.site-footer, footer.site-footer div, footer.site-footer p, footer.ss-footer, footer.ss-footer div, footer.ss-footer p { background-color: #301321; color: #fff9fb; }
footer.site-footer a, footer.site-footer a:visited, footer.site-footer a:hover, footer.ss-footer a, footer.ss-footer a:visited, footer.ss-footer a:hover { color: #fff9fb; -webkit-text-fill-color: #fff9fb; background-color: #301321; }
h1, h2, h3 { font-family: var(--display); line-height: 1.08; text-wrap: balance; margin: 0; }
h1 { font-size: clamp(34px, 4.4vw, 56px); }
h2 { font-size: clamp(26px, 3vw, 36px); }
h3 { font-size: 20px; }
p { text-wrap: pretty; }
a { color: var(--accent); }
.skip { position: fixed; left: 8px; top: 8px; width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; z-index: 30; }
	.skip:focus { position: fixed; left: 8px; top: 8px; width: auto; height: auto; clip: auto; clip-path: none; background: var(--surface); padding: 8px 12px; z-index: 30; }
.site-header { background-color: #fff9fb; background-image: linear-gradient(#fff9fb, #fff9fb); color: #301321; color-scheme: light only; forced-color-adjust: none; position: sticky; top: 0; z-index: 4; width: 100%; margin: 0; left: 0; }
.bar { width: min(var(--container), calc(100% - 32px)); margin: 0 auto; min-height: 64px; display: flex; align-items: center; gap: 20px; }
.brand { display: flex; align-items: center; gap: 10px; color: var(--text); text-decoration: none; font-family: var(--display); font-weight: 700; }
.brand img { width: 36px; height: 36px; }
.nav { display: flex; gap: 18px; align-items: center; }
.nav a { color: #301321; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; background: transparent; }
.nav a[aria-current="page"] { text-decoration: underline; text-underline-offset: 6px; }
.menu-button { display: none; }
.site-footer { background: #301321; color: #fff9fb; padding: 40px 0 28px; color-scheme: light; }
.site-footer a, .site-footer a:link, .site-footer a:hover, .site-footer a:visited, .site-footer a:active, .site-footer strong, .site-footer p, .site-footer div, .site-footer span { color: #fff9fb; -webkit-text-fill-color: #fff9fb; background-color: transparent; }
.foot { width: min(var(--container), calc(100% - 32px)); margin: 0 auto; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
.foot strong { display: block; margin-bottom: 8px; }
.foot a { display: block; padding: 6px 0; text-decoration: none; color: #fff9fb; }
.foot a:hover { text-decoration: underline; }
.smallprint { width: min(var(--container), calc(100% - 32px)); margin: 24px auto 0; font-size: 14px; }
.tool { background: var(--surface); border-radius: var(--radius); padding: 20px; display: grid; gap: 14px; }
.drop { border: 2px dashed var(--accent); border-radius: var(--radius); padding: 20px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
.drop.drag-over { background: var(--accent-soft); border-style: solid; }
.choose, .button, .play-button { min-height: 44px; border-radius: var(--radius-control); border: 2px solid var(--accent); background: var(--surface); color: var(--accent); font: 600 16px/1 var(--font); padding: 0 16px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; }
.choose:hover, .button:hover, .play-button:hover { background: var(--accent-soft); }
.choose:active, .button:active, .play-button:active { background: #e3b3c6; }
.button.primary { background: var(--accent); color: var(--on-accent); }
.button.primary:hover { background: #6e1033; }
.button.primary:active { background: #571028; }
.button.primary[aria-disabled="true"] { opacity: .55; }
.row { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; }
label { display: grid; gap: 6px; font-size: 14px; font-weight: 600; }
input[type="text"], input[type="email"], textarea, select { min-height: 44px; border: 2px solid var(--secondary); border-radius: var(--radius-control); background: #fff; color: var(--text); font: 16px/1.4 var(--font); padding: 8px 12px; }
input:focus, select:focus, textarea:focus { border-color: var(--accent); outline: none; }
.progress { height: 10px; background: var(--accent-soft); border-radius: 99px; overflow: hidden; }
.progress > span { display: block; height: 100%; background: var(--accent); }
.receipt { display: grid; gap: 10px; }
.receipt-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 340px); gap: 12px 16px; align-items: start; }
.receipt-head > .receipt-summary { grid-column: 1; }
.receipt-head > .button { grid-column: 1; justify-self: start; }
.receipt-head > section { grid-column: 2; grid-row: 1 / span 3; }
.receipt-body { display: grid; }
@media (max-width: 760px) { .receipt-head { grid-template-columns: 1fr; } .receipt-head > section { grid-column: 1; grid-row: auto; } }
.part { display: grid; grid-template-columns: 1fr auto auto; gap: 10px; align-items: center; background: var(--accent-soft); border-radius: 12px; padding: 10px 12px; }
.play-button[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.field-error { color: var(--bad); background: var(--bad-ink); padding: 12px; border-radius: 10px; }
.prose { max-width: 78ch; }
.prose p, .prose li { line-height: 1.6; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.price-card { background: var(--surface); border-radius: var(--radius); padding: 24px; display: grid; gap: 10px; align-content: start; }
.price-card.recommended { outline: 3px solid var(--accent); }
.price { font-family: var(--display); font-size: 40px; }
.contact-form { display: grid; gap: 12px; max-width: 560px; }
@media (max-width: 760px) {
  .nav { display: none; }
  .nav.open { display: flex; flex-direction: column; position: absolute; top: 64px; left: 0; right: 0; background: var(--surface); padding: 12px 16px; }
  .menu-button { display: inline-flex; margin-left: auto; }
  .foot, .grid-2 { grid-template-columns: 1fr; }
  .part { grid-template-columns: 1fr; }
  h1 { font-size: 32px; }
}

.site-header{position:sticky;top:0;z-index:20;background:#fff9fb;color:#301321;color-scheme:light;border-bottom:0}
.bar{display:flex;align-items:center;gap:24px;width:min(1120px,calc(100% - 40px));max-width:none;margin:0 auto;padding:12px 0;min-height:64px;box-sizing:border-box}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;color:var(--text);text-decoration:none;min-height:44px}
.brand img{width:32px;height:32px}
.nav{display:flex;gap:8px;margin-left:8px}
.nav a{color:var(--text);text-decoration:none;padding:10px 12px;min-height:44px;display:inline-flex;align-items:center;border-radius:10px}
.nav a[aria-current="page"]{background:var(--surface-alt)}
.nav a:hover{background:var(--surface-alt)}
.menu-btn{display:none;margin-left:auto;min-height:44px;min-width:44px;background:var(--surface-alt);border:0;border-radius:10px;font:inherit;padding:0 14px;cursor:pointer}
.skip{position:fixed;left:8px;top:8px;width:1px;height:1px;margin:0;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;z-index:30}
	.skip:focus{position:fixed;left:8px;top:8px;width:auto;height:auto;clip:auto;clip-path:none;background:#fff;padding:8px;z-index:30}
.foot{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;width:min(1120px,calc(100% - 40px));max-width:none;margin:0 auto;padding:40px 0 16px;box-sizing:border-box}
.foot a{display:block;color:#fff9fb;min-height:32px;padding:6px 0}
		.foot-note{width:100%;max-width:none;margin:0;padding:0;color:#fff9fb;box-sizing:border-box}
			.foot a.shipsite{display:block;width:auto;margin:12px 0 0;max-width:none;color:#fff9fb}
	.desk{display:flex;align-items:center;gap:8px;margin-left:8px}
	.desk a,.guides summary,.header-cta{color:#301321;text-decoration:none;min-height:44px;display:inline-flex;align-items:center;padding:10px 12px;border-radius:10px;background:#fff9fb}
	.desk a[aria-current="page"],.desk a:hover,.guides summary:hover,.header-cta:hover{background:var(--surface-alt)}
	.guides{position:relative}
	.guides summary{cursor:pointer;list-style:none}
	.guides summary::-webkit-details-marker{display:none}
	.guides div{position:absolute;top:100%;left:0;min-width:220px;background:var(--surface);border-radius:12px;padding:8px;display:grid;box-shadow:0 8px 24px #30132133}
	.guides div a{color:#301321;display:block;background:#fff9fb}
	.header-cta{margin-left:auto;font-weight:650}
	.phone-menu{display:none;background:#fff9fb;color:#301321}
	@media(max-width:800px){
	  .desk{display:none}
	  .phone-menu{display:flex;flex-direction:column;background:#fff9fb;color:#301321;padding:12px 16px}
		  .phone-menu a{color:#301321;background:#fff9fb;text-decoration:none;min-height:44px;display:flex;align-items:center}
	}
.page{width:100%;max-width:none;margin:0;padding:24px 0;box-sizing:border-box}
	/* Reading measure sits on main (globals.css) so it beats main{width:min(1120px)}.
	   68ch of Public Sans 17px is about 72 characters a line, inside 45–90. */
	main:has(.page.reading),main:has(section.first.narrow){width:min(1120px,calc(100% - 40px))}
	main:has(.page.reading) .page.reading,main:has(section.first.narrow) section.first.narrow{max-width:none;width:auto}
	.page .block,section.first .lede,section.first > .hint,.page .facts li,.page .faq p{max-width:none}
.lede{font-size:18px;line-height:1.5;max-width:none}
section.first{cursor:pointer}
.hero-intro,.sample-credit{width:min(1120px,calc(100% - 40px));margin:12px auto 0;max-width:68ch;font-size:16px;line-height:1.45}
	section.first .splitter,section.first a,section.first input,section.first select,section.first label{cursor:auto}
	section.first a,section.first button,section.first summary,section.first [role="button"]{cursor:pointer}
section.first:has(.band-drop){outline:3px dashed var(--accent);outline-offset:-6px}
h1{font-size:clamp(32px,4vw,48px);line-height:1.15;margin:8px 0 12px;text-wrap:balance}
h2{font-size:28px;margin:0 0 12px;text-wrap:balance}
.facts,.steps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0;padding:0;list-style:none}
.facts li,.steps li{display:block;margin:0;line-height:1.55;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px}
			.facts li strong,.steps li strong{display:inline;font-weight:700;line-height:1.55;margin:0}
			.facts li strong::after,.steps li strong::after{content:" "}
			.fact-body,.step-body{display:inline;line-height:1.55;margin:0}
	ul.scan,ol.scan{margin:0 0 14px;padding:0 0 0 1.25em;max-width:68ch;line-height:1.5}
	ul.scan li,ol.scan li{margin:0 0 6px;line-height:1.5}
.table-wrap{overflow-x:auto;margin:12px 0}
.table-wrap table{width:100%;border-collapse:collapse;background:var(--surface)}
.table-wrap caption{text-align:left;font-weight:700;padding:0 0 8px}
.table-wrap th,.table-wrap td{border:1px solid var(--line);padding:10px 12px;text-align:left;vertical-align:top}
.table-wrap tbody th{min-width:11rem;white-space:nowrap}
	@media(max-width:800px){
	  .facts,.steps{grid-template-columns:1fr}
	  .table-wrap thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
	  .table-wrap,.table-wrap table,.table-wrap tbody,.table-wrap tr{display:block;min-width:0;width:100%}
	  .table-wrap tr{border:1px solid var(--line);margin:0 0 12px}
	  .table-wrap tbody th,.table-wrap td{display:block;border:0;border-bottom:1px solid var(--line);min-width:0;white-space:normal}
	  .table-wrap td::before{content:attr(data-label);display:block;font-weight:700;font-size:13px}
	}
.table-wrap thead th{background:var(--surface-alt)}
.table-wrap tbody tr:nth-child(even){background:var(--accent-soft)}
.splitter.tool-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);box-shadow:0 8px 24px #30132122;padding:16px;display:grid;gap:14px}
.prose{max-width:72ch;font-size:17px;line-height:1.55}
.prose p{margin:0 0 14px}
.section{padding:28px 0}
.plans{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.plan{background:var(--surface);border-radius:16px;padding:20px}
.plan.rec{outline:3px solid var(--accent)}
.price{font-size:36px;font-weight:700;margin:8px 0}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:12px;background:var(--accent);color:#fff;text-decoration:none;font-weight:650;border:0;cursor:pointer}
.btn.quiet{background:transparent;color:var(--text);text-decoration:underline}
.form{display:grid;gap:12px;max-width:560px}
.form input,.form textarea,.form select{font:inherit;padding:12px;border-radius:12px;border:2px solid #8a4a62;background:#fff;min-height:44px}
.form textarea{min-height:140px}
.guide-grid{display:grid;grid-template-columns:1fr 280px;gap:32px}
@media(max-width:800px){
  .menu-btn{display:inline-flex}
  .nav{display:none;position:absolute;left:0;right:0;top:64px;background:var(--surface);flex-direction:column;padding:12px}
  .nav.open{display:flex}
  .plans,.guide-grid,.foot{grid-template-columns:1fr}
	  .page{width:100%;padding:16px 0;box-sizing:border-box}
	}
	/* Last in the sheet so it wins over a { color: var(--accent) }. Dark scheme
	   was painting footer links #301321 on the #301321 footer (text-invisible). */
	html,body{color-scheme:light;background-color:#efabc2;color:#301321}
	header.site-header,header.site-header .bar,header.site-header nav,header.site-header .guides div,header.site-header .phone-menu,header.ss-header,header.ss-header .ss-header-row,header.ss-header nav{background-color:#fff9fb;color:#301321;color-scheme:light;forced-color-adjust:none}
		header.site-header a,header.site-header a:link,header.site-header a:visited,header.site-header a:hover,header.site-header a:active,header.site-header summary,header.site-header button,header.site-header div,header.ss-header a,header.ss-header a:link,header.ss-header a:visited,header.ss-header a:hover,header.ss-header a:active,header.ss-header summary,header.ss-header div,header.ss-header div a{color:#301321;-webkit-text-fill-color:#301321;background-color:#fff9fb;background-image:linear-gradient(#fff9fb,#fff9fb);forced-color-adjust:none;color-scheme:light only}
	footer.site-footer,footer.site-footer .foot,footer.site-footer div,footer.site-footer p{background-color:#301321;color:#fff9fb;color-scheme:light;forced-color-adjust:none}
	footer.site-footer a,footer.site-footer a:link,footer.site-footer a:visited,footer.site-footer a:hover,footer.site-footer a:active,footer.site-footer strong,footer.site-footer span{color:#fff9fb;-webkit-text-fill-color:#fff9fb;background-color:#301321;forced-color-adjust:none}
	`;
