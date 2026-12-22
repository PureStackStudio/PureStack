import type { SiteStyleConfig } from '@purestack/ts-common'
import { runInDom } from '@purestack/ts-minidom'
import { describe, expect, it, vi } from 'vitest'
import type { TsSsgThemeApi } from './runtimeGlobals'

interface ThemeFixture {
  readyState?: DocumentReadyState
  defaultTheme?: SiteStyleConfig['defaultTheme']
  stored?: string | null
  prefersDark?: boolean
  storageBlocked?: boolean
}

async function withThemeRuntime(
  run: (document: Document, api: TsSsgThemeApi) => void,
  {
    readyState = 'complete',
    defaultTheme = 'system',
    stored = 'dark',
    prefersDark = false,
    storageBlocked = false,
  }: ThemeFixture = {},
) {
  vi.resetModules()
  await runInDom(
    '<html><body><button data-theme-toggle></button><div id="app"></div></body></html>',
    async (document) => {
      Object.assign(document, { readyState })
      if (stored !== null) localStorage.setItem('ts-ssg-theme', stored)
      if (storageBlocked) vi.stubGlobal('localStorage', undefined)
      vi.stubGlobal('themeSwitchThemes', ['light', 'dark'])
      vi.stubGlobal('themeSwitchDefault', defaultTheme)
      vi.stubGlobal('matchMedia', () => ({ matches: prefersDark }))
      vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
        run(0)
        return 1
      })
      try {
        await import('./themeSwitch')
        const api = window.tsSsgTheme
        if (!api) throw new Error('Theme runtime did not initialize')
        run(document, api)
      } finally {
        vi.unstubAllGlobals()
      }
    },
  )
}

function requireElement(selector: string): Element {
  const element = document.querySelector(selector)
  if (!element) throw new Error(`Missing theme fixture: ${selector}`)
  return element
}

describe('initial theme', () => {
  it.each([
    ['system', false, null, 'light'],
    ['system', true, null, 'dark'],
    ['dark', false, null, 'dark'],
    ['light', true, null, 'light'],
    ['dark', true, 'light', 'light'],
    ['light', false, 'dark', 'dark'],
    ['dark', false, 'removed', 'dark'],
    ['system', true, 'removed', 'dark'],
  ] as const)(
    'resolves default %s, prefersDark=%s and stored %s to %s without saving',
    async (defaultTheme, prefersDark, stored, expected) => {
      await withThemeRuntime(
        (document, api) => {
          expect(api.get()).toBe(expected)
          expect(document.documentElement.getAttribute('data-theme')).toBe(
            expected,
          )
          expect(
            requireElement('[data-theme-toggle]').getAttribute('aria-pressed'),
          ).toBe(String(expected === 'dark'))
          expect(localStorage.getItem('ts-ssg-theme')).toBe(stored)
        },
        { defaultTheme, prefersDark, stored },
      )
    },
  )

  it('uses the site default and still switches when storage is blocked', async () => {
    await withThemeRuntime(
      (_document, api) => {
        expect(api.get()).toBe('dark')
        requireElement('[data-theme-toggle]').dispatchEvent(new Event('click'))
        expect(api.get()).toBe('light')
      },
      { defaultTheme: 'dark', stored: null, storageBlocked: true },
    )
  })
})

describe('theme toggle refresh', () => {
  it('binds new toggles without changing the theme or duplicating handlers', async () => {
    await withThemeRuntime((document, api) => {
      const original = requireElement('[data-theme-toggle]')
      expect(original.getAttribute('aria-pressed')).toBe('true')
      const app = requireElement('#app')
      app.innerHTML = '<button data-theme-toggle aria-pressed="false"></button>'
      const added = requireElement('#app button')
      api.refresh()
      api.refresh()
      api.refresh(null)
      expect(added.getAttribute('aria-pressed')).toBe('true')
      expect(api.get()).toBe('dark')
      expect(localStorage.getItem('ts-ssg-theme')).toBe('dark')
      expect(api.list()).toEqual(['light', 'dark'])

      added.dispatchEvent(new Event('click'))
      expect(api.get()).toBe('light')
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
      expect(localStorage.getItem('ts-ssg-theme')).toBe('light')
      expect(original.getAttribute('aria-pressed')).toBe('false')
      expect(added.getAttribute('aria-pressed')).toBe('false')

      original.dispatchEvent(new Event('click'))
      expect(api.get()).toBe('dark')
      expect(added.getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('refreshes a scope including the root toggle, and repairs existing pressed state', async () => {
    await withThemeRuntime((_document, api) => {
      const original = requireElement('[data-theme-toggle]')
      original.setAttribute('aria-pressed', 'false')
      const app = requireElement('#app')
      app.innerHTML =
        '<button data-theme-toggle><span data-theme-toggle></span></button>'
      const toggle = requireElement('#app button')
      const nested = requireElement('#app span')
      api.refresh(toggle)
      expect(toggle.getAttribute('aria-pressed')).toBe('true')
      expect(nested.getAttribute('aria-pressed')).toBe('true')
      expect(original.getAttribute('aria-pressed')).toBe('false')
      api.refresh(app)
      toggle.dispatchEvent(new Event('click'))
      expect(api.get()).toBe('light')
      nested.dispatchEvent(new Event('click'))
      expect(api.get()).toBe('dark')

      original.setAttribute('aria-pressed', 'false')
      api.refresh(original)
      expect(original.getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('binds a clone of a previously initialized toggle', async () => {
    await withThemeRuntime((_document, api) => {
      const original = requireElement('[data-theme-toggle]')
      const clone = original.cloneNode(true) as Element
      requireElement('#app').appendChild(clone)
      api.refresh(clone)
      api.refresh(clone)
      clone.dispatchEvent(new Event('click'))
      expect(api.get()).toBe('light')
      expect(original.getAttribute('aria-pressed')).toBe('false')
    })
  })

  it('allows refresh before DOMContentLoaded without binding twice at startup', async () => {
    await withThemeRuntime(
      (document, api) => {
        api.refresh()
        document.dispatchEvent(new Event('DOMContentLoaded'))
        const toggle = requireElement('[data-theme-toggle]')
        expect(toggle.getAttribute('aria-pressed')).toBe('true')
        toggle.dispatchEvent(new Event('click'))
        expect(api.get()).toBe('light')
      },
      { readyState: 'loading' },
    )
  })
})
