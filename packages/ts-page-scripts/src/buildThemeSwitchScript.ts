import type { SiteStyleConfig } from '@purestack/ts-common'
import { buildEmbeddedThemeSwitchScript } from './embed/themeSwitch.embed'

/**
 * Builds the inline theme switcher runtime.
 *
 * Usage (runtime):
 *   window.tsSsgTheme.get()
 *   window.tsSsgTheme.list()
 *   window.tsSsgTheme.set(theme: string)
 *   window.tsSsgTheme.refresh(root?: Element | null)
 *
 * Behavior:
 * - Reads preferred theme from localStorage key "ts-ssg-theme" if present.
 * - Uses the site default or prefers-color-scheme without saving that choice.
 * - Uses scoped theme stylesheets loaded as <link data-theme="...">.
 * - Adds data-theme and data-theme-ready attributes on <html>.
 * - Refresh binds newly rendered toggles and syncs their pressed state.
 */
export function buildThemeSwitchScript(
  themes: string[],
  defaultTheme: SiteStyleConfig['defaultTheme'] = 'system',
) {
  const unique = [...new Set(themes)]
  const serialized = JSON.stringify(unique)
  const payload = `"use strict";var themeSwitchThemes=${serialized},themeSwitchDefault=${JSON.stringify(defaultTheme)};`
  return `(function(){${payload}${buildEmbeddedThemeSwitchScript()}})();`
}
