/** "Rs 1,00,000" — whole rupees with South Asian (lakh) digit grouping, as in the Figma screens. */
export function formatCurrency(amount: number): string {
  return `Rs ${Math.round(amount).toLocaleString('en-IN')}`
}
