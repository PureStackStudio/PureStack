import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { themeSkins, themes } from '@purestack/ts-style'
import { describe, expect, it } from 'vitest'
import { resolveSiteConfig } from './config'

describe('resolveSiteConfig sitemap', () => {
  it('resolves desktop and mobile sidebar offsets from defaults, file and input', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-offsets-'))
    try {
      const input = { rootDir: tempRoot, contentDir: tempRoot }
      expect(resolveSiteConfig(input).docLayout).toEqual({
        sidebarTop: '5.5625rem',
        sidebarTopMobile: '4.875rem',
      })
      fs.writeFileSync(
        path.join(tempRoot, 'siteConfig.json'),
        JSON.stringify({
          docLayout: { sidebarTop: '8rem', sidebarTopMobile: '72px' },
        }),
      )
      expect(resolveSiteConfig(input).docLayout).toEqual({
        sidebarTop: '8rem',
        sidebarTopMobile: '72px',
      })
      expect(
        resolveSiteConfig({
          ...input,
          docLayout: { sidebarTop: ' calc(5rem + 8px) ' },
        }).docLayout,
      ).toEqual({ sidebarTop: 'calc(5rem + 8px)', sidebarTopMobile: '72px' })
      expect(
        resolveSiteConfig({
          ...input,
          docLayout: { sidebarTop: '  ', sidebarTopMobile: '0px' },
        }).docLayout,
      ).toEqual({ sidebarTop: '8rem', sidebarTopMobile: '0px' })
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })
  it('resolves siteConfig outDir relative to contentDir', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'apps', 'admin', 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({ outDir: '../dist' }),
      )

      const config = resolveSiteConfig({ rootDir, contentDir })
      expect(config.outDir).toBe(path.resolve(contentDir, '../dist'))
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })

  it('resolves siteConfig publishDir relative to contentDir', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'apps', 'admin', 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({ publishDir: '../publish' }),
      )

      const config = resolveSiteConfig({ rootDir, contentDir })
      expect(config.publishDir).toBe(path.resolve(contentDir, '../publish'))
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })

  it('applies theme skin from siteConfig.json', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({ style: { theme: { skin: 'standard' } } }),
      )

      const config = resolveSiteConfig({ rootDir, contentDir })
      const standard = themeSkins.standard.create()
      expect(config.style.theme.palette.light.accent).toBe(
        standard.light.accent,
      )
      expect(config.style.theme.palette.dark.accent).toBe(standard.dark.accent)
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })

  it('provides logo defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.favicon).toBeUndefined()
    expect(config.logo).toMatchObject({ brand: 'Pure Stack', href: '/' })
    expect(config.logo.layout).toBeUndefined()
    expect(config.logo.markStyle).toBeUndefined()
  })

  it('provides style defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.publishDir).toBe(path.join(process.cwd(), 'dist', 'publish'))
    expect(config.basePath).toBe('')
    expect(config.preview).toEqual({
      title: undefined,
      description: undefined,
      image: undefined,
      imageAlt: undefined,
      imageWidth: undefined,
      imageHeight: undefined,
      siteName: undefined,
      type: undefined,
      locale: undefined,
      twitterCard: undefined,
      twitterSite: undefined,
      twitterCreator: undefined,
    })
    expect(config.i18n).toEqual({
      enabled: false,
      defaultLocale: '',
      locales: [],
      urlStrategy: 'prefix-all',
      queryParam: 'lang',
      cookieName: 'ts-ssg.lang',
    })
    expect(config.style.enabled).toBe(true)
    expect(config.style.fileName).toBe('site.css')
    expect(config.style.href).toBe('/assets/site.css')
    expect(config.style.themes).toEqual(['light', 'dark'])
    expect(config.style.defaultTheme).toBe('system')
    expect(config.style.pretty).toBe(false)
  })

  it('resolves the default theme independently of stylesheet order', () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-theme-'))
    try {
      const input = { rootDir, contentDir: rootDir }
      const file = path.join(rootDir, 'siteConfig.json')
      fs.writeFileSync(
        file,
        JSON.stringify({
          style: { themes: ['dark', 'light'], defaultTheme: 'dark' },
        }),
      )
      expect(resolveSiteConfig(input).style).toMatchObject({
        themes: ['light', 'dark'],
        defaultTheme: 'dark',
      })
      for (const defaultTheme of ['light', 'system'] as const) {
        expect(
          resolveSiteConfig({ ...input, style: { defaultTheme } }).style
            .defaultTheme,
        ).toBe(defaultTheme)
      }
      fs.writeFileSync(
        file,
        JSON.stringify({ style: { defaultTheme: 'auto' } }),
      )
      expect(() => resolveSiteConfig(input)).toThrow('style.defaultTheme')
    } finally {
      fs.rmSync(rootDir, { recursive: true, force: true })
    }
  })

  it('normalizes basePath from site config and input', () => {
    expect(
      resolveSiteConfig({
        rootDir: process.cwd(),
        basePath: 'admin-panel/',
      }).basePath,
    ).toBe('/admin-panel')

    expect(
      resolveSiteConfig({
        rootDir: process.cwd(),
        basePath: '/',
      }).basePath,
    ).toBe('')
  })

  it('rejects invalid basePath values', () => {
    expect(() =>
      resolveSiteConfig({
        rootDir: process.cwd(),
        basePath: 'https://example.com/docs',
      }),
    ).toThrowError(/basePath/)
  })

  it('applies style pretty override from input', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      style: {
        pretty: true,
      },
    })
    expect(config.style.pretty).toBe(true)
  })

  it('resolves style.enabled from file with input taking precedence', () => {
    const tempDir = path.join(process.cwd(), '.tmp')
    fs.mkdirSync(tempDir, { recursive: true })
    const contentDir = fs.mkdtempSync(path.join(tempDir, 'style-enabled-'))
    try {
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({ style: { enabled: false } }),
      )
      expect(resolveSiteConfig({ contentDir }).style.enabled).toBe(false)
      expect(
        resolveSiteConfig({ contentDir, style: { enabled: true } }).style
          .enabled,
      ).toBe(true)
    } finally {
      fs.rmSync(contentDir, { recursive: true, force: true })
    }
  })

  it('provides html defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.html.minify).toBe(false)
  })

  it('provides page toc defaults and accepts overrides', () => {
    expect(resolveSiteConfig({ rootDir: process.cwd() }).pageToc).toEqual({
      enabled: true,
      tone: 'neutral',
    })

    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      pageToc: {
        enabled: false,
        tone: 'accent',
      },
    })

    expect(config.pageToc).toEqual({
      enabled: false,
      tone: 'accent',
    })
  })

  it('provides auth defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.auth).toEqual({
      enabled: false,
      signUp: true,
      signedInStorageKey: 'signed-in-hint',
    })
  })

  it('resolves auth overrides from input config', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      auth: {
        enabled: true,
        signUp: false,
        signedInStorageKey: 'site:auth:signed-in',
      },
    })
    expect(config.auth).toEqual({
      enabled: true,
      signUp: false,
      signedInStorageKey: 'site:auth:signed-in',
    })
  })

  it('applies html minify override from input', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      html: {
        minify: true,
      },
    })
    expect(config.html.minify).toBe(true)
  })

  it('enables script cache busting by default and accepts overrides', () => {
    expect(resolveSiteConfig({ rootDir: process.cwd() }).scripts).toEqual({
      cacheBusting: true,
      codeCopy: true,
      menuRuntime: true,
      themeSwitch: true,
      sharedLibraries: ['regor'],
    })

    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      scripts: {
        cacheBusting: false,
        codeCopy: false,
        menuRuntime: false,
        themeSwitch: false,
      },
    })
    expect(config.scripts.cacheBusting).toBe(false)
    expect(config.scripts.codeCopy).toBe(false)
    expect(config.scripts.menuRuntime).toBe(false)
    expect(config.scripts.themeSwitch).toBe(false)
  })

  it.each(['codeCopy', 'menuRuntime', 'themeSwitch'] as const)(
    'resolves scripts.%s from file with input taking precedence',
    (setting) => {
      const tempDir = path.join(process.cwd(), '.tmp')
      fs.mkdirSync(tempDir, { recursive: true })
      const contentDir = fs.mkdtempSync(path.join(tempDir, 'page-runtime-'))
      try {
        fs.writeFileSync(
          path.join(contentDir, 'siteConfig.json'),
          JSON.stringify({ scripts: { [setting]: false } }),
        )
        expect(resolveSiteConfig({ contentDir }).scripts[setting]).toBe(false)
        expect(
          resolveSiteConfig({ contentDir, scripts: { [setting]: true } })
            .scripts[setting],
        ).toBe(true)
      } finally {
        fs.rmSync(contentDir, { recursive: true, force: true })
      }
    },
  )

  it('resolves shared libraries from file and input while always including Regor', () => {
    const contentDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'ts-ssg-libraries-'),
    )
    try {
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({
          scripts: { sharedLibraries: ['file-library', 'file-library'] },
        }),
      )
      expect(resolveSiteConfig({ contentDir }).scripts.sharedLibraries).toEqual(
        ['regor', 'file-library'],
      )
      expect(
        resolveSiteConfig({
          contentDir,
          scripts: {
            sharedLibraries: [
              '@scope/library',
              '@scope/library/extra',
              'regor',
            ],
          },
        }).scripts.sharedLibraries,
      ).toEqual(['regor', '@scope/library', '@scope/library/extra'])
      expect(
        resolveSiteConfig({ contentDir, scripts: { sharedLibraries: [] } })
          .scripts.sharedLibraries,
      ).toEqual(['regor'])
      for (const sharedLibraries of [
        'invalid',
        [''],
        ['../local'],
        ['https://example.com/lib.js'],
        [7],
      ]) {
        fs.writeFileSync(
          path.join(contentDir, 'siteConfig.json'),
          JSON.stringify({ scripts: { sharedLibraries } }),
        )
        expect(() => resolveSiteConfig({ contentDir })).toThrow(
          'scripts.sharedLibraries',
        )
      }
    } finally {
      fs.rmSync(contentDir, { recursive: true, force: true })
    }
  })

  it('resolves logo presentation and noninteractive overrides', () => {
    const logo = {
      brand: 'Calc Core',
      subtitle: 'Backend engine',
      suffix: '.',
      href: null,
      icon: 'iconoir:cube',
      imageSrc: '/assets/logo.svg',
      imageSrcDark: '/assets/logo-dark.svg',
      size: 'lg',
      layout: 'stacked',
      appearance: 'badge',
      markStyle: 'soft',
      wordmarkStyle: 'gradient',
      shape: 'circle',
      tone: 'info',
      brandColor: '#123456',
      accentColor: '#2266aa',
      markBackground: '#fff',
      markColor: '#123456',
      brandSize: 'clamp(1.5rem, 3vw, 3rem)',
      subtitleSize: '0.75rem',
      markSize: '3rem',
      gap: '1rem',
      ariaLabel: 'Calc Core identity',
      monogram: 'CC',
    } as const
    const config = resolveSiteConfig({ rootDir: process.cwd(), logo })
    expect(config.logo).toEqual(logo)
  })

  it('resolves favicon icon names from config', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      favicon: 'iconoir:cube',
    })
    expect(config.favicon).toBe('iconoir:cube')
  })

  it('preserves classic logo selection, indexed colors and all responsive dimensions', () => {
    const logo = {
      component: 'ClassicLogo',
      brand: 'PureStack',
      href: '/',
      subtitle: 'AI-Native Frontend',
      letterColors: '111122',
      subtitleLetterColors: '0',
      colors: ['#888', '#fff', '#00ff88'],
      logoBackground: 2,
      logoForeground: 1,
      ...Object.fromEntries(
        ['brandSize', 'subtitleSize', 'iconSize', 'subtitleInset'].flatMap(
          (name) =>
            ['', 'Sm', 'Md', 'Lg', 'Xl'].map((suffix, i) => [
              name + suffix,
              `${i + 1}rem`,
            ]),
        ),
      ),
    }
    const config = resolveSiteConfig({ rootDir: process.cwd(), logo })
    expect(config.logo).toMatchObject(logo)
  })

  it('resolves preview defaults from siteConfig file and input config', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({
          preview: {
            title: 'File Title',
            description: 'File description.',
            image: '/file.png',
            imageAlt: 'File image',
            imageWidth: 1200,
            imageHeight: 630,
            siteName: 'File Site',
            type: 'website',
            locale: 'en_US',
            twitterCard: 'summary_large_image',
            twitterSite: '@file',
            twitterCreator: '@fileCreator',
          },
        }),
      )

      const config = resolveSiteConfig({
        rootDir,
        contentDir,
        preview: {
          title: 'Input Title',
          imageHeight: 720,
          twitterCreator: '@inputCreator',
        },
      })

      expect(config.preview).toEqual({
        title: 'Input Title',
        description: 'File description.',
        image: '/file.png',
        imageAlt: 'File image',
        imageWidth: 1200,
        imageHeight: 720,
        siteName: 'File Site',
        type: 'website',
        locale: 'en_US',
        twitterCard: 'summary_large_image',
        twitterSite: '@file',
        twitterCreator: '@inputCreator',
      })
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })

  it('resolves i18n config when locales are configured', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      i18n: {
        defaultLocale: 'en',
        locales: ['tr', 'en', 'tr'],
        urlStrategy: 'hidden',
        queryParam: 'locale',
        cookieName: 'site.lang',
      },
    })

    expect(config.i18n).toEqual({
      enabled: true,
      defaultLocale: 'en',
      locales: ['en', 'tr'],
      urlStrategy: 'hidden',
      queryParam: 'locale',
      cookieName: 'site.lang',
    })
  })

  it('throws when i18n is enabled without a default locale', () => {
    expect(() =>
      resolveSiteConfig({
        rootDir: process.cwd(),
        i18n: {
          enabled: true,
        },
      }),
    ).toThrowError(/defaultLocale/)
  })

  it('provides sitemap defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.sitemap).toEqual({
      enabled: false,
      baseUrl: '',
      fileName: 'sitemap.xml',
      robots: {
        enabled: true,
        fileName: 'robots.txt',
        userAgent: '*',
        allow: ['/'],
        disallow: [],
        crawlDelay: undefined,
        host: undefined,
        additionalSitemaps: [],
        customDirectives: [],
      },
    })
  })

  it('normalizes sitemap base url and validates enabled mode', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      sitemap: {
        enabled: true,
        baseUrl: 'https://docs.example.com///',
      },
    })
    expect(config.sitemap.baseUrl).toBe('https://docs.example.com')
    expect(config.sitemap.robots.allow).toEqual(['/'])
  })

  it.each([
    ['  https://docs.example.com///  ', 'https://docs.example.com'],
    ['', ''],
    ['   ', ''],
    ['///', ''],
    ['https://docs.example.com/path', 'https://docs.example.com/path'],
    [
      `https://docs.example.com/${'/'.repeat(200_000)}x`,
      `https://docs.example.com/${'/'.repeat(200_000)}x`,
    ],
    [
      `https://docs.example.com${'/'.repeat(200_000)}`,
      'https://docs.example.com',
    ],
  ])('normalizes sitemap base URL case %#', (baseUrl, expected) => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      sitemap: { baseUrl },
    })
    expect(config.sitemap.baseUrl).toBe(expected)
  })

  it('resolves robots directives from sitemap config', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      sitemap: {
        enabled: true,
        baseUrl: 'https://docs.example.com',
        robots: {
          fileName: 'seo/robots.txt',
          userAgent: 'Googlebot',
          allow: [' / ', '/docs/'],
          disallow: ['/private/'],
          crawlDelay: 1.5,
          host: 'docs.example.com',
          additionalSitemaps: ['https://docs.example.com/news-sitemap.xml'],
          customDirectives: ['# robots config'],
        },
      },
    })
    expect(config.sitemap.robots.fileName).toBe('seo/robots.txt')
    expect(config.sitemap.robots.userAgent).toBe('Googlebot')
    expect(config.sitemap.robots.allow).toEqual(['/', '/docs/'])
    expect(config.sitemap.robots.disallow).toEqual(['/private/'])
    expect(config.sitemap.robots.crawlDelay).toBe(1.5)
    expect(config.sitemap.robots.host).toBe('docs.example.com')
    expect(config.sitemap.robots.additionalSitemaps).toEqual([
      'https://docs.example.com/news-sitemap.xml',
    ])
    expect(config.sitemap.robots.customDirectives).toEqual(['# robots config'])
  })

  it('throws when sitemap is enabled without baseUrl', () => {
    expect(() =>
      resolveSiteConfig({
        rootDir: process.cwd(),
        sitemap: { enabled: true, baseUrl: '' },
      }),
    ).toThrowError(/baseUrl/)
  })

  it('provides consent defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.consent.enabled).toBe(false)
    expect(config.consent.storageKey).toBe('ts-ssg-consent')
    expect(config.consent.policyVersion).toBe('1')
    expect(config.consent.categories[0]).toMatchObject({
      id: 'necessary',
      required: true,
    })
    expect(config.consent.services).toEqual([])
  })

  it('resolves consent overrides and validates service categories', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      consent: {
        enabled: true,
        policyVersion: '2026-02-12',
        categories: [
          { id: 'necessary', label: 'Necessary', required: true },
          { id: 'analytics', label: 'Analytics' },
        ],
        services: [
          {
            id: 'ga4',
            category: 'analytics',
            scripts: [
              {
                src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST',
                async: true,
              },
              { content: 'window.dataLayer = window.dataLayer || [];' },
            ],
          },
        ],
      },
    })
    expect(config.consent.enabled).toBe(true)
    expect(config.consent.policyVersion).toBe('2026-02-12')
    expect(config.consent.services).toHaveLength(1)
    expect(config.consent.services[0]?.category).toBe('analytics')
    expect(config.consent.services[0]?.scripts).toHaveLength(2)
  })

  it('resolves relative config URLs from the content root', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      style: { href: 'assets/custom.css' },
      logo: {
        href: './',
        imageSrc: './assets/../assets/logo.svg?v=2',
        imageSrcDark: 'assets\\logo-dark.svg#mark',
      },
      consent: {
        privacyPolicyUrl: 'legal/privacy/',
        categories: [
          { id: 'necessary', label: 'Necessary', required: true },
          { id: 'analytics', label: 'Analytics' },
        ],
        services: [
          {
            id: 'stats',
            category: 'analytics',
            scripts: [{ src: 'scripts/stats.js' }],
          },
        ],
      },
    })

    expect(config.style.href).toBe('/assets/custom.css')
    expect(config.logo.href).toBe('/')
    expect(config.logo.imageSrc).toBe('/assets/logo.svg?v=2')
    expect(config.logo.imageSrcDark).toBe('/assets/logo-dark.svg#mark')
    expect(config.consent.privacyPolicyUrl).toBe('/legal/privacy/')
    expect(config.consent.services[0]?.scripts[0]?.src).toBe(
      '/scripts/stats.js',
    )
  })

  it('keeps root-absolute and external config URLs as written', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      style: { href: '/assets/site.css' },
      logo: {
        href: 'https://example.com/',
        imageSrc: 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E',
      },
      consent: { privacyPolicyUrl: 'https://example.com/privacy' },
    })

    expect(config.style.href).toBe('/assets/site.css')
    expect(config.logo.href).toBe('https://example.com/')
    expect(config.logo.imageSrc).toBe('data:image/svg+xml,%3Csvg%3E%3C/svg%3E')
    expect(config.consent.privacyPolicyUrl).toBe('https://example.com/privacy')
  })

  it('throws when consent service points to an unknown category', () => {
    expect(() =>
      resolveSiteConfig({
        rootDir: process.cwd(),
        consent: {
          categories: [{ id: 'necessary', required: true }],
          services: [
            {
              id: 'ga4',
              category: 'analytics',
              scripts: [{ src: 'https://example.com/a.js' }],
            },
          ],
        },
      }),
    ).toThrowError(/unknown category/)
  })

  it('normalizes pagefind exclude paths', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      pagefind: {
        enabled: true,
        excludePaths: ['privacy', '/imprint', '/terms/', ' /privacy/ '],
      },
    })
    expect(config.pagefind.enabled).toBe(true)
    expect(config.pagefind.excludePaths).toEqual([
      '/privacy/',
      '/imprint/',
      '/terms/',
    ])
  })

  it('enables pagefind by default', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.pagefind).toEqual({
      enabled: true,
      excludePaths: [],
    })
  })

  it('provides analytics defaults', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.analytics.ga4.enabled).toBe(false)
    expect(config.analytics.ga4.measurementId).toBeUndefined()
    expect(config.analytics.ga4.serviceId).toBe('ga4')
    expect(config.analytics.ga4.consentCategory).toBe('analytics')
  })

  it('enables ga4 when measurement id is configured', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      analytics: {
        ga4: {
          measurementId: 'g-test1234',
        },
      },
    })
    expect(config.analytics.ga4.enabled).toBe(true)
    expect(config.analytics.ga4.measurementId).toBe('G-TEST1234')
  })

  it('resolves automatic ga4 consent registration through the default analytics plugin', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      consent: {
        enabled: true,
      },
      analytics: {
        ga4: {
          measurementId: 'G-TEST1234',
        },
      },
    })
    const ga4Service = config.consent.services.find(
      (entry) => entry.id === 'ga4',
    )
    expect(ga4Service?.ga4MeasurementId).toBe('G-TEST1234')
  })

  it('throws when ga4 is enabled without measurement id', () => {
    expect(() =>
      resolveSiteConfig({
        rootDir: process.cwd(),
        analytics: {
          ga4: {
            enabled: true,
          },
        },
      }),
    ).toThrowError(/measurementId/)
  })

  it('applies built-in theme skin from input', () => {
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      style: {
        theme: {
          skin: 'standard',
        },
      },
    })
    const standard = themeSkins.standard.create()
    expect(config.style.theme.palette.light.accent).toBe(standard.light.accent)
    expect(config.style.theme.palette.dark.accent).toBe(standard.dark.accent)
  })

  it('accepts theme skin preset lists from input', () => {
    const presets = ['site-a', 'site-b']
    const config = resolveSiteConfig({
      rootDir: process.cwd(),
      style: {
        theme: {
          skin: 'standard',
          presets,
        },
      },
    })
    const standard = themeSkins.standard.create(presets)
    expect(config.style.theme.palette.light.accent).toBe(standard.light.accent)
    expect(config.style.theme.palette.dark.accent).toBe(standard.dark.accent)
  })

  it('applies registered theme skins with presets from siteConfig.json', () => {
    const skinName = 'test-registered-skin'
    themes.registerSkin(skinName, {
      create: (presets) => {
        const skin = themeSkins.standard.create(presets)
        const accent =
          presets?.join('|') === 'site-a|site-b' ? '#123456' : '#654321'
        return {
          light: { ...skin.light, accent },
          dark: { ...skin.dark, accent },
        }
      },
    })

    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({
          style: {
            theme: {
              skin: skinName,
              presets: ['site-a', 'site-b'],
            },
          },
        }),
      )

      const config = resolveSiteConfig({ rootDir, contentDir })
      expect(config.style.theme.palette.light.accent).toBe('#123456')
      expect(config.style.theme.palette.dark.accent).toBe('#123456')
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })

  it('throws when theme skin is unknown', () => {
    expect(() =>
      resolveSiteConfig({
        rootDir: process.cwd(),
        style: {
          theme: {
            skin: 'unknown' as never,
          },
        },
      }),
    ).toThrowError(/Unknown theme skin/)
  })

  it('resolves mdx highlighter from siteConfig file', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({
          mdx: {
            highlighter: 'highlightjs',
            disableHighlighter: false,
            compileMdAsMdx: false,
          },
        }),
      )

      const config = resolveSiteConfig({ rootDir, contentDir })
      expect(config.mdx.highlighter).toBe('highlightjs')
      expect(config.mdx.disableHighlighter).toBe(false)
      expect(config.mdx.compileMdAsMdx).toBe(false)
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })

  it('defaults mdx highlighter to highlightjs', () => {
    const config = resolveSiteConfig({ rootDir: process.cwd() })
    expect(config.mdx.highlighter).toBe('highlightjs')
    expect(config.mdx.disableHighlighter).toBe(false)
    expect(config.mdx.compileMdAsMdx).toBe(true)
  })

  it('prefers input mdx over siteConfig file', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-ssg-config-'))
    try {
      const rootDir = path.join(tempRoot, 'repo-root')
      const contentDir = path.join(rootDir, 'content')
      fs.mkdirSync(contentDir, { recursive: true })
      fs.writeFileSync(
        path.join(contentDir, 'siteConfig.json'),
        JSON.stringify({
          mdx: {
            highlighter: 'shiki',
            disableHighlighter: true,
            compileMdAsMdx: false,
          },
        }),
      )

      const config = resolveSiteConfig({
        rootDir,
        contentDir,
        mdx: {
          highlighter: 'highlightjs',
          disableHighlighter: false,
          compileMdAsMdx: true,
        },
      })

      expect(config.mdx.highlighter).toBe('highlightjs')
      expect(config.mdx.disableHighlighter).toBe(false)
      expect(config.mdx.compileMdAsMdx).toBe(true)
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })
})
