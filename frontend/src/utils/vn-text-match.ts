export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a PDF text item matches a significant part of the target snippet
 * using accent-insensitive token-window matching.
 */
export function matchTextSnippet(itemText: string, targetSnippet: string): boolean {
  const normItem = normalizeVietnamese(itemText);
  const normTarget = normalizeVietnamese(targetSnippet);

  if (!normItem || !normTarget || normItem.length < 3) return false;
  if (normTarget.includes(normItem) && normItem.length >= 8) return true;
  if (normItem.includes(normTarget)) return true;

  const targetTokens = normTarget.split(' ').filter((t) => t.length >= 2);
  const itemTokens = normItem.split(' ').filter((t) => t.length >= 2);
  if (itemTokens.length < 2 || targetTokens.length < 2) return false;

  const targetSet = new Set(targetTokens);
  let hits = 0;
  for (const tok of itemTokens) {
    if (targetSet.has(tok)) hits += 1;
  }

  return hits >= Math.min(3, itemTokens.length) && hits / itemTokens.length >= 0.65;
}
