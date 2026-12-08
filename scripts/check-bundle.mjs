import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'

// Fails the build when dist/ exceeds the budgets in perf-budgets.json.
// Initial = everything index.html loads before the app runs: the entry script, its modulepreloads and the stylesheet.
const distAssets = 'dist/assets'
if (!existsSync(distAssets)) {
  console.error('check-bundle: dist/assets missing — run the production build first.')
  process.exit(1)
}

const sizeKb = (name) => statSync(`${distAssets}/${name}`).size / 1024
const html = readFileSync('dist/index.html', 'utf8')
const initial = [...new Set([...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.(?:js|css))"/g)].map((match) => match[1]))]
const total = (extension) => initial.filter((name) => name.endsWith(extension)).reduce((sum, name) => sum + sizeKb(name), 0)
const largest = readdirSync(distAssets).reduce((max, name) => (sizeKb(name) > max.kb ? { name, kb: sizeKb(name) } : max), { name: '', kb: 0 })

const budgets = JSON.parse(readFileSync('perf-budgets.json', 'utf8'))
const checks = [
  { label: 'initial JS', actual: total('.js'), budget: budgets.initialJsKb },
  { label: 'initial CSS', actual: total('.css'), budget: budgets.initialCssKb },
  { label: `largest chunk (${largest.name})`, actual: largest.kb, budget: budgets.largestChunkKb },
]

let failed = false
for (const { label, actual, budget } of checks) {
  const status = actual <= budget ? 'ok ' : 'OVER'
  if (actual > budget) failed = true
  console.log(`check-bundle: ${status} ${label} = ${actual.toFixed(1)} kB (budget ${budget} kB)`)
}
process.exit(failed ? 1 : 0)
