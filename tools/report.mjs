import fs from 'node:fs'
import assert from 'node:assert/strict'
const matrix = JSON.parse(fs.readFileSync('docs/matrix.json', 'utf8'))
const lines = fs.readFileSync('brand/source/021-Codex.txt', 'utf8').split('\n')
const keys = lines.filter((s) => /^(F\d\d |0\d  )/.test(s)).map((s) => s.split(' ')[0])
assert.equal(keys.length, 58)
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const labels = {
  'verified local': 'متحقق محلياً',
  incomplete: 'غير مكتمل',
  'dependency blocked': 'ينتظر مدخلات',
  'future physical operation': 'تشغيل ميداني لاحق',
  'verified staging': 'اختبار بيئة التجهيز',
  'live verified': 'متحقق فعلياً',
}
const link = (name, prefix = '') => {
  const path = prefix + name
  if (!fs.existsSync(path)) throw Error('Missing evidence or implementation file ' + path)
  return '<a href="' + esc(path) + '">' + esc(name) + '</a>'
}
const rows = keys
  .map((k) => {
    const row = matrix[k]
    assert.ok(Object.values(row).every(Boolean))
    const title = esc(row.requirement.slice(k.length).replace(/^\s*\/?\s*/, ''))
    return `<details data-state="${row.state}" data-id="${k}"><summary><b>${k}</b><strong>${title}</strong><small>${row.state}</small></summary>
 <article>${k.length === 3 ? '<blockquote>' + esc(lines.find((l) => l.startsWith(k + '  ')).split(' — ')[1]) + '</blockquote>' : ''}
 <h3>Implemented scope</h3><p>${esc(row.controls)}</p><h3>Limits and next steps</h3><p>${esc(row.blocker)}</p>
 <dl>${[
   ['Entry', esc(row.entry)],
   ['Owner', esc(row.owner)],
   ['Dependency', esc(row.dependency)],
   [
     'Source',
     row.path
       .split(', ')
       .map((x) => link(x))
       .join(' · '),
   ],
   ['Test', esc(row.test)],
   [
     'Evidence',
     row.evidence
       .split(', ')
       .map((x) => link(x, 'evidence/'))
       .join(' · '),
   ],
 ]
   .map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>')
   .join('')}</dl></article></details>`
  })
  .join('\n')
const options = Object.keys(labels)
  .map(
    (status) =>
      '<option value="' +
      status +
      '">' +
      status +
      ' · ' +
      labels[status] +
      ' (' +
      keys.filter((k) => k.length === 3 && matrix[k].state === status).length +
      ')</option>',
  )
  .join('')
fs.writeFileSync(
  'MATRIX.html',
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>021 · Execution record</title><style>
@font-face{font-family:dm;src:url(public/latin.woff2)}@font-face{font-family:ar;src:url(public/arabic.woff2)}
*{box-sizing:border-box}body{margin:auto;padding:56px 5% 100px;background:#faf8f3;color:#01133f;max-width:1200px;font:16px/1.55 dm,ar,sans-serif}
header{display:flex;justify-content:space-between;align-items:center}img{width:108px}h1{font:normal clamp(40px,6vw,78px)/1.1 Georgia,serif;letter-spacing:-.04em;margin:50px 0 10px}
nav,summary{display:flex;gap:20px;align-items:center;flex-wrap:wrap}nav{margin:28px 0}input,select,button{min-height:46px;color:inherit;font:inherit;padding:9px 12px;border:1px solid #a99f93;background:transparent;border-radius:4px;max-width:100%}button{background:#01133f;color:#faeddd;cursor:pointer}
details{border-top:1px solid #c9c4b9}summary{padding:22px 0;cursor:pointer}summary b{min-width:42px}summary strong{flex:1}small{font-weight:600;font-size:14px}summary::after{content:'+'}details[open] summary::after{content:'−'}
article{padding:8px 5% 27px;background:#faeddd}dt,h3{font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px}p{margin-top:0}dl{display:grid;grid-template-columns:minmax(80px,1fr) 4fr;gap:9px}dd{margin:0;overflow-wrap:anywhere}a{color:inherit}blockquote{margin:20px 0;font-family:Georgia,serif;font-size:20px}
@media(max-width:600px){small{width:100%}summary{gap:9px}body{padding-top:30px}}
</style><header><img src="public/logo.png" alt="021"><span lang="ar" dir="rtl">سجل التنفيذ والتحقق</span></header><h1>Execution record</h1><p>8 sections · 50 features · Private evaluation only</p>
<p>Counts in the filter cover the fifty numbered features. Open any row for the acceptance scope, owner, implementation, evidence and specific limitations. Local verification uses fixtures. Staging checks cover named paths in the private preview. No live trading.</p>
<nav><input id="query" type="search" placeholder="Search · بحث" aria-label="Search records"><select aria-label="Filter by status" id="status"><option value="">All states · الكل</option>${options}</select><button id="toggle">Expand visible</button><output id="n" aria-live="polite"></output></nav>${rows}
<script>const query=document.getElementById('query'),statusBox=document.getElementById('status'),items=[...document.querySelectorAll('details')],toggle=document.getElementById('toggle');function update(){let count=0; for(const item of items){item.hidden=!item.textContent.toLowerCase().includes(query.value.toLowerCase())||!!(statusBox.value&&(statusBox.value!==item.dataset.state||item.dataset.id.length!==3)); if(!item.hidden) count++} document.getElementById('n').value=count+' rows';}query.oninput=statusBox.onchange=update; toggle.onclick=()=>{let open=items.some(item=>!item.hidden&&!item.open);for(const item of items)if(!item.hidden)item.open=open;toggle.textContent=open?'Collapse':'Expand visible'};update()</script></html>`,
)
