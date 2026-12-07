/** Dependency ownership rules — docs/PHASE-0-IMPLEMENTATION-PLAN.md §4. Run: npm run depcheck */
module.exports = {
  forbidden: [
    {
      name: 'no-dexie-outside-core-db',
      comment: 'Only core/db may import Dexie directly.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/core/db/' },
      to: { path: 'dexie' },
    },
    {
      name: 'no-firebase-sdk-outside-core-firebase',
      comment: 'Only core/firebase may import the Firebase SDK.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/core/firebase/' },
      to: { path: '^firebase/' },
    },
    {
      name: 'no-core-internals-outside-core',
      comment: 'Features/components/store must go through repository interfaces. src/app is the composition root and may wire bootstrap modules.',
      severity: 'error',
      from: { path: '^src/', pathNot: ['^src/core/', '^src/app/'] },
      to: { path: '^src/core/(db|firebase|sync)/' },
    },
    {
      name: 'engine-is-pure',
      comment: 'The engine must not import React, Firebase, Dexie, Zustand, or i18n.',
      severity: 'error',
      from: { path: '^src/core/engine/' },
      to: { path: '(^react|/react$|^react-|firebase|dexie|zustand|i18next|react-i18next)' },
    },
    {
      name: 'components-stay-presentational',
      comment: 'Shared components receive data via props; no db/firebase/sync/repository imports. Pure helpers (core/currency, core/dates, core/engine) are allowed.',
      severity: 'error',
      from: { path: '^src/components/' },
      to: { path: '^src/core/(db|firebase|sync|repository)/' },
    },
    {
      name: 'store-isolated',
      comment: 'Zustand stores depend on types only.',
      severity: 'error',
      from: { path: '^src/store/' },
      to: { pathNot: ['^src/types/', 'node_modules/zustand/', '^\\./'] },
    },
    {
      name: 'types-depend-on-nothing',
      comment: 'Domain types are leaf modules.',
      severity: 'error',
      from: { path: '^src/types/' },
      to: { pathNot: '(^\\.\\./types/|^\\./)' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.app.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.tsx'] },
  },
}
