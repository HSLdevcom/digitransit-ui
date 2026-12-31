# Custom themes and configurations

A theme is a set of files named after its `CONFIG` value. The server config is the only one required.

## Where to configure what

| What | Where |
| --- | --- |
| Features, behavior, URLs, texts | `src/server/configs/<theme>.js` |
| Colors used by both JS and CSS | `colors` in the config, read in CSS with `config('colors.x')` |
| Font families | `fonts` in the config (`primary`, `narrow`, `id`), read in CSS with `config('fonts.x')` |
| Colors and sizes used only by CSS | `src/styles/themes/<theme>/theme.scss` |
| Logos and illustrations bundled into the client | `src/client/assets/images/<theme>/` |
| Favicon and app icons | `src/client/assets/images/<theme>/<theme>-favicon.png`, a square PNG of at least 512 px; the default favicon is used if missing |
| Icons | `src/client/assets/icons/<theme>/<id>.svg` |
| Files served as is, e.g. share images and GeoJSON | `static/assets/<theme>/` |
| Host names that select a theme | `themeMap` in `src/server/configs/default.js` |

For how stylesheets are organized, see [Styles](Styles.md).

## Adding a theme

```
yarn add-theme <name> '#RRGGBB' <optional navbar logo>
```

This creates the config and `theme.scss`, and adds the host mapping. Edit the files from there, using an
existing theme such as `oulu` as an example.

## Theme values

All themes share one stylesheet, and a theme only changes CSS custom properties. `theme.scss` starts with
a `@use` of its parent, `../waltti/theme` or `../default/theme`, and sets only what differs:

```scss
@use '../waltti/theme';

@layer theme {
  :root {
    --theme-secondary-color: #724f9f;
  }
}
```

To add a themeable value:

1. Define its default in `src/styles/themes/default/theme.scss`, using the value most themes want.
2. Add `$name: var(--name);` to `src/styles/abstracts/_variables.scss`.
3. Override it only in the themes that differ.

Colors JS also needs belong in the config, so they exist in one place: the default theme reads them
with `config('colors.primary')`. The function is in `scripts/build/sassConfigFunctions.js`, and a missing
key fails the build.

Font families are defined in the config's `fonts` (`primary`, `narrow`, `id`) as CSS `font-family` stacks, so
the map canvas, which can't use CSS variables, uses the same stacks. The default theme turns them into
`--font-family`, `--font-family-narrow` and `--id-font-family`. The font files are loaded from `URL.FONT`.

`--color-accent-primary-*` override `@hsl-fi` design system tokens, which color its buttons and links.

## Theme assets

- **Served files:** `static/assets/<theme>/`, using the exact `CONFIG` value as the directory name. They're
  served from `/assets/<theme>/...` after `scripts/build/copyStatic.js` copies them to `_static/`. A theme
  without a share image inherits `assets/default/social-share.png`.
- **Bundled images:** `src/client/assets/images/<theme>/`, with fallbacks in `default/`. A config names one
  relative to that directory, e.g. `logo: 'hsl/reittiopas-logo.svg'`, and `src/client/assets/assetUrl.js` resolves
  it to the built URL.
- **Icons:** `src/client/assets/icons/default/` holds every icon, and a theme overrides or adds icons with files
  of the same name. `scripts/build/buildSprites.js` builds each sprite sheet, and a config selects one with
  `sprites: 'assets/svg-sprite.<theme>.svg'` (see [Webpack](Webpack.md)).
  Use a theme's CSS when only the color differs, through `fill`, `currentColor` or a custom property. Add a
  theme icon when the shape differs, and don't put theme classes or hidden paths in an SVG.

`test/unit/server/configs/staticAssets.test.js` checks that config asset URLs point at existing files and
that nothing in `static/assets/` is unreferenced.

## Selecting a theme

- **Production:** `yarn start` picks the theme per request from the host name, using `themeMap`. Set
  `CONFIG=<theme> yarn start` to force one.
- **Development:** `CONFIG=<theme> yarn dev`. Host mapping isn't available.
- **Build:** `yarn build` builds every theme in `src/server/configs/`. With `CONFIG` set, it only builds that
  theme and `default`.
