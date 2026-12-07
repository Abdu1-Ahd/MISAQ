# Decision Log

[PRD](PRD.md) wins over everything here.

| # | Decision | Why |
|---|----------|-----|
| D1 | ISO 8601 UTC strings in the domain; Firestore `Timestamp` only in converters | Never mix representations |
| D2 | Dexie is the only app-data cache; Firestore persistence off | No competing caches that can diverge |
| D3 | `version` +1 on Manager writes; join does not bump it; conflicts surface, never retry silently | Single writer keeps sync simple |
| D4 | Mock mode for development; production builds reject it | Run without Firebase |
| D5 | Self-hosted Plus Jakarta Sans; English only | PRD F-32 |
| D6 | Monthly steps clamp to the month's last day (Jan 31 -> Feb 28) | Predictable dates |
| D7 | Rules are tested in the emulator and deployed only from the repo | Rules are the security layer |
| D8 | Tailwind 4 `@theme` tokens only | One source of styling |
| D9 | Member names are snapshots taken at join or Renew | No per-member reads |
| D10 | Periods carry `managerId` and `memberIds` | No extra lookups in period rules |
| D11 | `memberOrder` is a list of user IDs; index = turn | Simple drag reorder |
| D12 | Any tab may drain the sync queue; each operation is claimed atomically | Simpler than leader election |
| D13 | Only connectivity errors retry | Avoid wasting quota |
| D14 | Roster as IDs on the Kameti, one record per period (not per member per period) | Far fewer reads on the free tier |
| D15 | Join requires an invite, proven through a private join record | Closes open self-join; keeps tokens hidden |
| D16 | Free (Spark) tier only: no Cloud Functions, managed backups or point-in-time recovery | PRD §7.1 |
