# @purestack/ts-page-scripts

Browser behavior for PureStack's generated pages. The exported builders return
inline JavaScript for theme switching, consent, navigation, menus, tabs,
dialogs, search, and other page features.

The site generator uses these builders when it adds interactive components to
static HTML. The package also exports TypeScript types for the browser APIs
exposed by those scripts, such as `TsSsgTabsApi` and `TsSsgModalApi`.

`pageScriptsPlugin()` supplies a head template that adds page runtimes before
the selected page template runs. It is enabled by default by `@purestack/ts-ssg` and can
also be imported from this package:

```ts
import { pageScriptsPlugin } from '@purestack/ts-page-scripts'
```

It preserves site configuration, page layout gates,
and the site's base path. Theme startup belongs to `@purestack/ts-theme`;
the plugin adds component-specific Tabs/Modal embeds through `onPageDocument`. Recorded component placement overrides frontmatter, and Tabs remains before Modal when both target the same parent.

Set `scripts.codeCopy` to `false` in `siteConfig.json` to omit the copy-code
runtime while keeping the other page runtimes. Navigation's runtime is omitted
when `navigation.mode` is `"none"` or the page's `layout.showNav` is `false`.
The dropdown menu runtime is separate from sidebar navigation and supports
components such as `BtnGroup` and `SignIn`. Set `scripts.menuRuntime` to `false`
to omit its positioning and dismissal behavior; it defaults to `true`.

For custom templates that handle their own theme selection, set
`scripts.themeSwitch` to `false`. The theme plugin then omits both the theme
startup script and the CSS rule that hides the body until `data-theme-ready`
is set. Generated theme stylesheets remain available; the custom template is
responsible for selecting the theme. The setting defaults to `true`.

Reactive browser apps can call `window.tsSsgTheme?.refresh()` after rendering
theme toggles. Pass an element to refresh only that element and its descendants:

```ts
window.tsSsgTheme?.refresh(appRoot)
```

Refresh binds new `[data-theme-toggle]` controls and synchronizes `aria-pressed`
with the current theme. Repeated calls do not add duplicate click handlers or
change the saved preference. The API also exposes `get()`, `list()`, and
`set(theme)`, and its `TsSsgThemeApi` type is exported from this package.

To omit the page runtimes, set `defaultPlugins: false` in `purestack.config.ts`
or build options and list the other plugins you need.

Three separate plugins from this package are also enabled by default:

| Factory                 | Plugin name                 | Responsibility                                                                                                        |
| ----------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `authStateHintPlugin()` | `purestack:auth-state-hint` | Apply the signed-in hint before stylesheets load, when auth is enabled                                                |
| `consentPlugin()`       | `purestack:consent`         | Initialize the consent browser runtime when consent is enabled                                                        |
| `analyticsPlugin()`     | `purestack:analytics`       | Add direct GA4 scripts without consent, or contribute the consent-managed GA4 service during configuration resolution |

Each factory can be selected independently of `pageScriptsPlugin()`. Omitting
analytics removes automatic GA4 service registration as well as direct scripts;
explicit user-defined consent services are preserved. When consent is enabled,
analytics never bypasses it, including when the consent runtime plugin is omitted.
The auth, consent, and analytics plugins own their corresponding configuration defaults and validation. Automatic GA4 registration runs in `config.finalize`, after every plugin's `config.normalize` phase and before factories or config hooks initialize. `resolveSiteConfig()` includes these plugins by default; pass `{ defaultPlugins: false, plugins: [...] }` as its second argument to choose them explicitly. Omitting the analytics plugin omits automatic GA4 registration. Analytics still respects explicitly configured consent when the consent runtime plugin is omitted.

For standalone `renderApp` calls, use `appendRuntimeScripts(document, runtimeEmbeds, frontmatter.embed)` from the renderer's `onRendered(document, runtimeEmbeds)` callback. The renderer itself has no knowledge of individual runtimes.

With consent enabled, Consent is included automatically. Visitors can reopen
preferences in two ways. Add `data-consent-action="open-panel"` to your own
`Btn` or `BtnLink`:

```html
<Btn variant="outline" data-consent-action="open-panel">
  Manage privacy settings
</Btn>

<BtnLink href="/legal/privacy/" variant="link" data-consent-action="open-panel">
  Privacy settings
</BtnLink>
```

Or place the default teleport area where you want the built-in settings button:

```html
<span class="consent-settings-teleport-area"></span>
```

SiteFooter already provides this area. If it is absent, no built-in settings
button is added. Custom buttons and links work without a teleport area.
