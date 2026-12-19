import { Page } from '@playwright/test'

/** Starts the browser already logged in, for tests whose subject isn't the login form itself. */
export async function useSession(page: Page, token: string) {
  await page.addInitScript((value) => sessionStorage.setItem('ledger.token', value), token)
}
