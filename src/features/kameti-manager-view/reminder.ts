/** What the Manager shares to remind the group. Names only: never a phone number. */
export const reminderText = (turn: string, paid: number, total: number, due: string[]) => `${turn}: ${paid} of ${total} paid. Still due: ${due.join(', ')}.`
