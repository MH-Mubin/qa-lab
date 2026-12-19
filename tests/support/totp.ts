import { generate } from 'otplib'

/** Codes come from otplib, an implementation independent of the app's own, so the two check each other. */
export const totpCode = (secret: string, epochSeconds = Date.now() / 1000) => generate({ secret, epoch: Math.floor(epochSeconds) })

/** A well-formed 6-digit code that is not the current one. */
export const wrongCode = (code: string) => String((Number(code) + 500_000) % 1_000_000).padStart(6, '0')
