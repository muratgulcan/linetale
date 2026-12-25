// Builds docs/index.html (the GitHub Pages demo): the example page plus a bar that introduces Linetale.
// Run after the example page changes: node scripts/demo.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const SITE = 'https://muratgulcan.github.io/linetale/', REPO = 'https://github.com/muratgulcan/linetale';
const TITLE = 'Linetale: flowcharts of your code that anyone on the team can read';
const ABOUT = 'A Claude Code plugin. Click a step to see its code and what each running line says. Every quoted line is checked against your source.';

const HEAD = `<title>${TITLE}</title>
<meta name="description" content="${ABOUT}">
<link rel="canonical" href="${SITE}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${ABOUT}">
<meta property="og:image" content="${SITE}flow-light.png">
<meta name="twitter:card" content="summary_large_image">`;
const STYLE = `.demo{display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px;padding:14px max(3vw,16px);background:var(--zone)}.demo p{margin:0;flex:1 1 380px}.demo a{color:var(--line);font-weight:600;display:inline-flex;align-items:center;min-height:44px;margin-inline-end:20px}
</style>`;
const BAR = `<body>
<div class="demo"><p><b>Linetale demo.</b> This page was made by a Claude Code plugin that draws how a part of your own project works. The shop is invented.</p><div><a href="${REPO}#install">Install Linetale</a><a href="${REPO}">View on GitHub</a></div></div>`;

const swap = (html, from, to) => {
  if (html.split(from).length !== 2) throw new Error(`Expected exactly one ${from} in the example page.`);
  return html.replace(from, () => to);
};

export const demo = () => {
  const html = fs.readFileSync(here('../examples/shop/.flows/order/order.html'), 'utf8').replace(/\r\n/g, '\n');
  const title = html.match(/<title>[^<]*<\/title>/)[0];
  return swap(swap(swap(html, title, HEAD), '</style>', STYLE), '<body>', BAR);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(here('../docs/index.html'), demo());
