export const START_BALANCE_CENTS = 50_000
export const DAILY_LIMIT_CENTS = 100_000
export const MIN_TRANSFER_CENTS = 1

export type TransferErrorCode =
  | 'VALIDATION'
  | 'RECIPIENT_NOT_FOUND'
  | 'SELF_TRANSFER'
  | 'ACCOUNT_FROZEN'
  | 'INSUFFICIENT_FUNDS'
  | 'DAILY_LIMIT'

export const TRANSFER_MESSAGES: Record<TransferErrorCode, string> = {
  VALIDATION: 'Amount must be a whole number of cents, at least 1.',
  RECIPIENT_NOT_FOUND: 'No account uses that email.',
  SELF_TRANSFER: "You can't send money to yourself.",
  ACCOUNT_FROZEN: 'This transfer involves a frozen account.',
  INSUFFICIENT_FUNDS: 'Your balance is too low for this transfer.',
  DAILY_LIMIT: 'This transfer would go over your daily limit of 1,000.00.',
}

export interface TransferCheck {
  amountCents: unknown
  sender: { id: number; balanceCents: number; frozen: boolean; sentTodayCents: number }
  recipient: { id: number; frozen: boolean } | null
}

/** Returns the first rule a transfer breaks, in a fixed order, or null if it may go ahead. */
export function checkTransfer(
  { amountCents, sender, recipient }: TransferCheck,
  dailyLimitCents = DAILY_LIMIT_CENTS,
): TransferErrorCode | null {
  if (typeof amountCents !== 'number' || !Number.isSafeInteger(amountCents) || amountCents < MIN_TRANSFER_CENTS) {
    return 'VALIDATION'
  }
  if (!recipient) return 'RECIPIENT_NOT_FOUND'
  if (recipient.id === sender.id) return 'SELF_TRANSFER'
  if (sender.frozen || recipient.frozen) return 'ACCOUNT_FROZEN'
  if (amountCents > sender.balanceCents) return 'INSUFFICIENT_FUNDS'
  if (sender.sentTodayCents + amountCents > dailyLimitCents) return 'DAILY_LIMIT'
  return null
}
