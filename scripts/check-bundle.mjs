import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'

// Fails the build when dist/ exceeds the budgets in perf-budgets.json.
// Initial = entry chunks (index-*.js/css) loaded on first paint; route chunks are separate.
const distAssets = 'dist/assets'
if (!existsSync(distAssets)) {
  console.error('check-bundle: dist/assets missing — run the production build first.')
  process.exit(1)
}

const files = readdirSync(distAssets).map((name) => {
  const kb = statSync(`${distAssets}/${name}`).size / 1024
  return { name, kb }
})

const initial = files.filter((f) => /^index-.*\.(js|css)$/.test(f.name))
const initialJs = initial.filter((f) => f.name.endsWith('.js')).reduce((sum, f) => sum + f.kb, 0)
const initialCss = initial.filter((f) => f.name.endsWith('.css')).reduce((sum, f) => sum + f.kb, 0)
const largest = files.reduce((max, f) => (f.kb > max.kb ? f : max), { name: '', kb: 0 })

const budgets = JSON.parse(readFileSync('perf-budgets.json', 'utf8'))
const checks = [
  { label: 'initial JS', actual: initialJs, budget: budgets.initialJsKb },
  { label: 'initial CSS', actual: initialCss, budget: budgets.initialCssKb },
  { label: `largest chunk (${largest.name})`, actual: largest.kb, budget: budgets.largestChunkKb },
]

let failed = false
for (const { label, actual, budget } of checks) {
  const status = actual <= budget ? 'ok ' : 'OVER'
  if (actual > budget) failed = true
  console.log(`check-bundle: ${status} ${label} = ${actual.toFixed(1)} kB (budget ${budget} kB)`)
}
process.exit(failed ? 1 : 0)
