import AxeBuilder from '@axe-core/playwright'
import { expect, Page, test } from '@playwright/test'

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Scans the page as it is now against WCAG 2.2 A and AA. A failure lists each broken rule and where it broke. */
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()
  if (violations.length) {
    await test.info().attach('axe-violations.json', { body: JSON.stringify(violations, null, 2), contentType: 'application/json' })
  }
  expect(violations.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([])
}
