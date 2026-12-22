import type {
  PageFrontmatter,
  PageOutlineItem,
  PageTemplateInput,
  SiteConfig,
  SiteConfigResolution,
  SiteStyleConfig,
  SiteStyles,
} from '@purestack/ts-common'
import { h } from '@purestack/ts-html'
import { buildThemeSwitchScript } from '@purestack/ts-page-scripts'
import {
  getStyleContext,
  registerNormalizeStyles,
  resolveThemeStyleLinks,
  runWithStyleContext,
  styleBuilder,
  type ThemeMode,
  type ThemeOptions,
  themes,
} from '@purestack/ts-style'
import { merge } from '@purestack/ts-util'
import {
  resolveDocLayoutConfig,
  resolveFavicon,
  resolvePageTocConfig,
  resolveStyleConfig,
} from './config'
import { registerDocLayoutStyles } from './docLayoutStyles'
import { writeGeneratedFavicon } from './favicon'
import { markdownPresentation } from './markdownPresentation'
import { registerMarkdownStyles } from './markdownStyles'
import { defaultTemplates, removeUnusedDocToc } from './templates'
import { writeStyles } from './writeStyles'

export { defaultTemplates } from './templates'

/** The default layouts, theme CSS, and critical theme startup. */
export function themePlugin() {
  return {
    name: 'purestack:theme',
    defaults: true,
    config: {
      resolve({ config, input, file }: SiteConfigResolution) {
        return {
          style: merge(resolveStyleConfig(input, file), config.style),
          docLayout: merge(
            resolveDocLayoutConfig(input.docLayout, file.docLayout),
            config.docLayout,
          ),
          pageToc: merge(
            resolvePageTocConfig(input.pageToc, file.pageToc),
            config.pageToc,
          ),
          favicon:
            config.favicon ?? resolveFavicon(input.favicon, file.favicon),
        }
      },
      normalize({ config }: SiteConfigResolution) {
        return {
          style: resolveStyleConfig({ style: config.style }, {}),
          docLayout: resolveDocLayoutConfig(config.docLayout),
          pageToc: resolvePageTocConfig(config.pageToc),
          favicon: resolveFavicon(config.favicon),
        }
      },
    },
    templates: defaultTemplates,
    markdown: { rehypePostPlugins: [markdownPresentation] },
    styles: createSiteStyles,
    head: renderThemeHead,
    hooks: {
      onPageDocument(
        _context: unknown,
        page: {
          document: Document
          frontmatter: PageFrontmatter
          outline: PageOutlineItem[]
        },
      ) {
        removeUnusedDocToc(page.document, page.frontmatter, page.outline)
      },
      onContentDiscovered: ({ config }: { config: SiteConfig }) =>
        writeGeneratedFavicon(config),
    },
  }
}

function createSiteStyles(config: SiteConfig): SiteStyles | undefined {
  const style = config.style
  if (!style) throw new Error('Theme styles require resolved style settings.')
  const context = getStyleContext()
  themes.setOptions(style.theme)
  style.theme = themes.getOptions()
  styleBuilder.reset()
  if (!style.enabled) return undefined
  registerNormalizeStyles()
  registerDocLayoutStyles()
  registerMarkdownStyles({
    includeShikiStyles:
      !config.mdx.disableHighlighter && config.mdx.highlighter === 'shiki',
  })
  return {
    get revision() {
      return runWithStyleContext(context, () => styleBuilder.revision)
    },
    links: (cacheKey) =>
      resolveThemeStyleLinks(style.href, style.themes, cacheKey),
    write: (input) =>
      runWithStyleContext(context, () =>
        writeStyles(
          {
            ...input,
            includeHljsTheme:
              !config.mdx.disableHighlighter &&
              config.mdx.highlighter === 'highlightjs',
          },
          style,
        ),
      ),
  }
}

function renderThemeHead({ head, site, styleLinks = [] }: PageTemplateInput) {
  if (site.style?.enabled === false) return head
  const options = themes.getOptions()
  const names = styleLinks.flatMap((link) =>
    link.dataTheme ? [link.dataTheme] : [],
  )
  const defaultTheme =
    site.scripts.themeSwitch !== false && names.length > 0
      ? (site.style?.defaultTheme ?? 'system')
      : undefined
  head.push(
    h('meta').attr({
      name: 'color-scheme',
      content: defaultTheme === 'light' ? 'light dark' : 'dark light',
    }),
  )
  for (const mode of themes.modes) {
    head.push(
      h('meta').attr({
        name: 'theme-color',
        media: `(prefers-color-scheme: ${mode})`,
        content: options.palette[mode].accent,
      }),
    )
  }
  head.push(h('style').raw(buildCriticalThemeStyle(options, defaultTheme)))
  for (const link of styleLinks) {
    head.push(
      h('link').attr({
        rel: link.rel,
        href: link.href,
        ...(link.media ? { media: link.media } : {}),
        ...(link.dataTheme ? { 'data-theme': link.dataTheme } : {}),
      }),
    )
  }
  if (defaultTheme)
    head.push(h('script').raw(buildThemeSwitchScript(names, defaultTheme)))
  return head
}

function buildCriticalThemeStyle(
  options: ThemeOptions,
  defaultTheme: SiteStyleConfig['defaultTheme'] | undefined,
) {
  function colors(mode: ThemeMode) {
    const neutral = options.palette[mode].semanticTone.neutral
    return `background:${neutral.canvas};color:${neutral.text.default};`
  }
  const initial = defaultTheme ?? 'system'
  const css = [
    `:root{color-scheme:${initial === 'system' ? 'light dark' : initial};}`,
    `html,body{${colors(initial === 'dark' ? 'dark' : 'light')}}`,
  ]
  if (initial === 'system') {
    css.push(
      `@media (prefers-color-scheme: dark){html,body{${colors('dark')}}}`,
    )
  }
  if (defaultTheme) {
    // Let a saved choice or a later toggle override the initial colors without
    // increasing the specificity of the html and body rules.
    for (const mode of themes.modes) {
      if (mode === defaultTheme) continue
      const active = `:where([data-theme="${mode}"])`
      css.push(
        `:root${active}{color-scheme:${mode};}`,
        `html${active},${active} body{${colors(mode)}}`,
      )
    }
    css.push('html:not([data-theme-ready]) body{visibility:hidden;}')
  }
  return css.join('')
}
