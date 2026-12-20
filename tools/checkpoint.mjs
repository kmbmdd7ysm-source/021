import fs from 'node:fs'
const rows = fs
  .readFileSync('brand/source/021-Codex.txt', 'utf8')
  .split('\n')
  .filter((l) => /^(F\d\d |0\d  )/.test(l))
const m = JSON.parse(fs.existsSync('docs/matrix.json') ? fs.readFileSync('docs/matrix.json') : '{}')
for (const line of rows) {
  const id = line.split(' ')[0]
  m[id] ??= {
    requirement: line.split(' — ')[0],
    path: '',
    entry: '',
    owner: 'CV 021',
    controls: '',
    dependency: '',
    test: '',
    evidence: '',
    state: 'incomplete',
    blocker: 'Pending review',
  }
}
if (process.argv[2])
  for (const id of process.argv[2].split(',')) Object.assign(m[id], JSON.parse(process.argv[3]))
fs.writeFileSync('docs/matrix.json', JSON.stringify(m, null, 2) + '\n')
fs.writeFileSync(
  'MATRIX.md',
  '# 021 • Execution record / سجل التنفيذ\n\nStatuses apply only to the evidenced scope. All data and product renders are private fixtures. Private staging checks cover only the listed routes and reservations. No live trading.\n\n' +
    [
      Object.keys(m['01']),
      Object.keys(m['01']).map(() => '---'),
      ...rows.map((l) => Object.values(m[l.split(' ')[0]])),
    ]
      .map((r) => '| ' + r.join(' | ') + ' |')
      .join('\n') +
    '\n',
)
if (process.argv[4]) fs.writeFileSync('RESUME.md', process.argv[4] + '\n')
