# Pull Request

## What & why

<!-- One or two sentences: what changed and why. Link the issue/phase item. -->

## Checklist

- [ ] `npm run lint` and `npm run typecheck` pass
- [ ] `npm run depcheck` passes (dependency-ownership graph)
- [ ] `npm run test` passes (unit + component)
- [ ] `npm run test:rules` passes (if Rules changed)
- [ ] `npm run build && npm run check-bundle` passes
- [ ] New UI uses design tokens/components — no raw color literals
- [ ] New persisted data went through a repository, not direct Dexie/Firestore calls
- [ ] Docs updated (README / DECISIONS.md) if a decision or contract changed

## Screenshots (UI changes)

<!-- Before/after at 360px width if copy is user-visible. -->
