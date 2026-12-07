/** Client-generated entity IDs (TRAD §7: client-generated document IDs). */
export function createId(): string {
  return crypto.randomUUID()
}
