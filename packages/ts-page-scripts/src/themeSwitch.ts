import type { SiteStyleConfig } from '@purestack/ts-common'
import type { TsSsgThemeApi } from './runtimeGlobals'

declare const themeSwitchThemes: string[] | undefined
declare const themeSwitchDefault: SiteStyleConfig['defaultTheme']

const themes = Array.isArray(themeSwitchThemes)
  ? themeSwitchThemes.filter((x): x is string => typeof x === 'string')
  : []

if (themes.length > 0) {
  const storageKey = 'ts-ssg-theme'
  const toggleSelector = '[data-theme-toggle]'
  const root = document.documentElement
  const boundToggles = new WeakSet<Element>()
  let themeReady = false

  function isValid(theme: string) {
    return themes.indexOf(theme) !== -1
  }
  function getStored() {
    try {
      return localStorage.getItem(storageKey) || ''
    } catch {
      return ''
    }
  }
  function setStored(theme: string) {
    try {
      localStorage.setItem(storageKey, theme)
    } catch {}
  }
  function prefersDark() {
    return (
      typeof globalThis.matchMedia === 'function' &&
      globalThis.matchMedia('(prefers-color-scheme: dark)').matches
    )
  }
  function resolvePreferred() {
    const stored = getStored()
    if (isValid(stored)) return stored
    if (themeSwitchDefault !== 'system' && isValid(themeSwitchDefault)) {
      return themeSwitchDefault
    }
    const preferred = prefersDark() ? 'dark' : 'light'
    return isValid(preferred) ? preferred : themes[0]
  }
  function markReady() {
    if (themeReady) return
    themeReady = true
    root.setAttribute('data-theme-ready', 'true')
  }
  function afterNextFrame(run: () => void) {
    globalThis.requestAnimationFrame(run)
  }
  function getThemeLinks() {
    return Array.from(
      document.querySelectorAll<HTMLLinkElement>(
        'link[rel="stylesheet"][data-theme]',
      ),
    )
  }
  function waitForThemeStyles() {
    const links = getThemeLinks()
    let pending = links.length
    if (pending === 0) {
      afterNextFrame(markReady)
      return
    }

    function finishLink() {
      pending -= 1
      if (pending === 0) afterNextFrame(markReady)
    }

    for (const link of links) {
      if (link.sheet != null) {
        finishLink()
        continue
      }
      link.addEventListener('load', finishLink, { once: true })
      link.addEventListener('error', finishLink, { once: true })
    }
  }
  function getToggles(scope?: Element | null) {
    const toggles = Array.from(
      (scope ?? document).querySelectorAll(toggleSelector),
    )
    if (scope?.matches(toggleSelector)) toggles.unshift(scope)
    return toggles
  }
  function syncToggles(theme: string, toggles = getToggles()) {
    for (let i = 0; i < toggles.length; i += 1) {
      toggles[i].setAttribute(
        'aria-pressed',
        theme === 'dark' ? 'true' : 'false',
      )
    }
  }
  function applyTheme(theme: string) {
    if (!isValid(theme)) return
    root.setAttribute('data-theme', theme)
    syncToggles(theme)
  }

  let current = resolvePreferred()
  root.setAttribute('data-theme', current)
  waitForThemeStyles()

  function refreshToggles(scope?: Element | null) {
    const toggles = getToggles(scope)
    for (let i = 0; i < toggles.length; i += 1) {
      const el = toggles[i]
      if (boundToggles.has(el)) continue
      boundToggles.add(el)
      el.addEventListener('click', () => {
        const idx = themes.indexOf(current)
        const next = themes[(idx + 1) % themes.length]
        themeApi.set(next)
      })
    }
    syncToggles(current, toggles)
  }

  const themeApi: TsSsgThemeApi = {
    get() {
      return current
    },
    list() {
      return themes.slice()
    },
    set(theme: string) {
      if (!isValid(theme)) return
      current = theme
      setStored(current)
      applyTheme(current)
    },
    refresh: refreshToggles,
  }
  globalThis.window.tsSsgTheme = themeApi

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => refreshToggles(), {
      once: true,
    })
  } else {
    refreshToggles()
  }
}
