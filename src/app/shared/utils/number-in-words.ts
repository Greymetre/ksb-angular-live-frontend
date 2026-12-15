const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

/** Indian numbering: 722148 -> "Seven Lakh Twenty Two Thousand One Hundred Forty Eight".
 *  Rounded to the nearest whole number; empty when that is zero or less. */
export function numberInWords(value: number | null | undefined): string {
  const whole = Math.round(Number(value) || 0);
  return whole > 0 ? words(whole) : '';
}

function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return join(TENS[Math.floor(n / 10)], n % 10);
  if (n < 1000) return join(`${ONES[Math.floor(n / 100)]} Hundred`, n % 100);
  if (n < 100000) return join(`${words(Math.floor(n / 1000))} Thousand`, n % 1000);
  if (n < 10000000) return join(`${words(Math.floor(n / 100000))} Lakh`, n % 100000);
  return join(`${words(Math.floor(n / 10000000))} Crore`, n % 10000000);
}

function join(head: string, rest: number): string {
  return rest ? `${head} ${words(rest)}` : head;
}
