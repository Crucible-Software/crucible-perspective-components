# Zero-Preflight Tailwind CSS v4 & SCSS for Ignition Perspective

Ignition Perspective renders Style Classes on components with a `.psc-` prefix (for example, `style.classes: "fg-card fg-p-4"` becomes `class="psc-cr-card psc-cr-p-4"` in the DOM) and breaks if you load a global CSS reset such as Tailwind Preflight.

Forge gives you **three zero-preflight paths** depending on your team's workflow:

## 1. Zero-Setup (Built Into the `.modl`)
Every Forge module automatically serves `/res/forge-ui/forge-ui-utilities.css` with `.psc-fg-*` and `.fg-*` utilities plus shadcn-styled cards, buttons, badges, alerts, dividers, and skeletons.
- Works out of the box on any View that contains at least one `forge.ui.*` component.
- To make `fg-*` classes available even on Views with zero Forge components, add one line to your project's `stylesheet.css`:
  ```css
  @import url("/res/forge-ui/forge-ui-utilities.css");
  ```

## 2. Purged Zero-Dependency Scanner (`perspective-css-gen.mjs`)
Scan your Perspective `view.json` files and emit only the `fg-*` classes your project references:
```sh
node tools/perspective-css-gen.mjs \
  /path/to/project/com.inductiveautomation.perspective/views \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```

## 3. Full Tailwind CSS v4 (Zero-Preflight) or Dart Sass / SCSS
Use `forge-tailwind.css` (Tailwind v4 with `prefix(fg)` and **no Preflight**) or `forge-theme.scss`, then run `--rewrite-psc` to emit Perspective `.psc-*` selectors:

```sh
# Tailwind CSS v4 -> Perspective stylesheet.css
npx @tailwindcss/cli -i tools/perspective-tailwind-scss/forge-tailwind.css -o /tmp/tw.css --minify
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/tw.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# Dart Sass / SCSS -> Perspective stylesheet.css
npx sass tools/perspective-tailwind-scss/forge-theme.scss /tmp/theme.css --no-source-map
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/theme.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```
