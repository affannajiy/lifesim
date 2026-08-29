/**
 * Formatting for the screen.
 *
 * Everything goes through `Intl`, and the locale is left undefined so the
 * browser uses the reader's own. Writing "1,200" by hand is a rule that is
 * wrong in most of the world.
 */

const money = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/** A balance or a salary. Negative values keep their sign, because debt is real. */
export function formatMoney(amount: number): string {
  return money.format(amount);
}
