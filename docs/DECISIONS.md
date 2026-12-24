# Decision Log

[PRD](PRD.md) wins over everything here.

| # | Decision | Why |
|---|----------|-----|
| D1 | ISO 8601 UTC strings in the domain; Firestore `Timestamp` only in converters | Never mix representations |
| D2 | Dexie is the only app-data cache; Firestore persistence off | No competing caches that can diverge |
| D3 | Manager edits send only the fields that changed; if two phones change the same field, the last one sent wins. `version` +1 on Manager writes; join does not bump it | An out-of-date phone cannot undo a newer change to something else |
| D4 | Mock mode for development; production builds reject it | Run without Firebase |
| D5 | Self-hosted Plus Jakarta Sans; English only | PRD F-32 |
| D6 | Monthly turns keep the day of the first turn (Apr 30 -> May 30) and use the last day only where a month is too short (Jan 31 -> Feb 28 -> Mar 31) | Predictable dates |
| D7 | Rules are tested in the emulator and deployed only from the repo | Rules are the security layer |
| D8 | Tailwind 4 `@theme` tokens only | One source of styling |
| D9 | Member names are snapshots taken at join or Renew | No per-member reads |
| D10 | Periods carry `managerId` and `memberIds` | No extra lookups in period rules |
| D11 | `memberOrder` is a list of user IDs; index = turn | Simple reordering |
| D12 | Any tab may drain the sync queue, one at a time (Web Lock where the browser has it); each operation is claimed atomically | Simpler than leader election |
| D13 | Only connectivity and used-up daily quota retry, without a limit, at most 5 minutes apart | They pass by themselves; giving up would block later changes |
| D14 | Roster as IDs on the Kameti, one record per period (not per member per period) | Far fewer reads on the free tier |
| D15 | Join requires an invite, proven through a private join record | Closes open self-join; keeps tokens hidden |
| D16 | Free (Spark) tier only: no Cloud Functions, managed backups or point-in-time recovery | PRD §7.1 |
