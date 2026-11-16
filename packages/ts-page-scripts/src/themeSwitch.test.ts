import { runInDom } from '@purestack/ts-minidom'
import { describe, expect, it, vi } from 'vitest'
import type { TsSsgThemeApi } from './runtimeGlobals'

async function withThemeRuntime(
  run: (document: Document, api: TsSsgThemeApi) => void,
  readyState: DocumentReadyState = 'complete',
) {
  vi.resetModules()
  await runInDom(
    '<html><body><button data-theme-toggle></button><div id="app"></div></body></html>',
    async (document) => {
      Object.assign(document, { readyState })
      localStorage.setItem('ts-ssg-theme', 'dark')
      vi.stubGlobal('themeSwitchThemes', ['light', 'dark'])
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
    await withThemeRuntime((document, api) => {
      api.refresh()
      document.dispatchEvent(new Event('DOMContentLoaded'))
      const toggle = requireElement('[data-theme-toggle]')
      expect(toggle.getAttribute('aria-pressed')).toBe('true')
      toggle.dispatchEvent(new Event('click'))
      expect(api.get()).toBe('light')
    }, 'loading')
  })
})
