# Themes — builds .140, .151

**Settings ▾ ▸ Themes** offers 28 looks for the frame around the work, and **Colour & comfort** eight more (below). **Original** is the default and is the page exactly
as it was; the others restyle only the shell. They change the buttons and how they are shaded and textured, the colours,
the frames, tabs and menus, the variable panel, and the typeface of the buttons on the analysis pages, the menus and
headings.
Results, tables, numbers, charts and console output are never restyled, and no tab or toolbar button moves, at any
window width. A choice applies at once and is kept with the other view settings (font, text size, palette) when the
page opens again, in that browser only.

| Group | Themes |
| --- | --- |
| GM26 colours (13) | Original, and the 12 of the last row |
| Modern (15) | Pill & Tint · Indigo Workspace · Midnight Lime · Aurora Glass · Pop Blocks · Clay Candy · Mono Studio · Cobalt · Coral Sunrise · Material You · Navy & Mint · Sunburst · Ruby · Gradient Line · Neon Night |
| In GM26's own colours (12) | Letterpress · Field Notebook · Bold Academic · Soft Clay · Frosted Glass · Night Studio · Varsity Orange · Desktop Classic · Swiss Grid · Forest Ledger · Material Tonal · Mesa |

| Colour & comfort (8, build .151) | Okabe–Ito · Blue & Amber · Teal & Rose · Cividis · Greyscale · Soft Dim · Warm Paper · Max Contrast |

Each card in Settings shows the theme's name and five colours; its tooltip describes it.

## Colour & comfort (build .151)

These eight are for colour vision and light sensitivity (`SETTINGS.md` says whom each is made for). They share one plain
layout, `comfort()` in `src/themes/themes.mjs`, and differ from the other themes in two ways:

- **`pal`**: they recolour the page itself, results included, through `palColor` (the function behind the Original
  palettes): `resaca`, `gray`, and three new ones, `dim`, `paper` and `max`.
- **`charts`**: Okabe–Ito, Blue & Amber, Teal & Rose and Cividis bring the colour-blind-safe chart colours, Greyscale the
  grey ones, until a choice is made in Settings (`CHARTS.md`).

How they were checked: the action colour and the accent colour of each theme were compared under simulated protanopia,
deuteranopia and tritanopia (Machado, Oliveira & Fernandes 2009, at full severity) with the CIEDE2000 difference; the
smallest is 21. Every text on nine screens (results, tables, a fitted regression and its checks, a chart, Browse,
Tests) was then measured in the browser under each theme and each Original palette: none falls below 4.5 : 1 where it was
above it in Original.

That check found an older fault. Part of the page's styles named their colours directly (`#194F39`), so no palette could
change them: on those nine screens 98 texts read below 4.5 : 1 under Night and as many under Terminal, mostly on the
Regression page (dark text left on a dark ground). `tools/build.py` now turns every such colour into a page colour on the way into `index.html`
(`themed_colours`): `var(--c194F39,#194F39)` is the same colour as before in Original, and follows any palette. What must
keep its colour is listed there in `KEEP_COLOUR` (the site bar, colour pickers, the white ground of drawings). A test
fails if a fixed colour comes back.

## How it works

- `src/themes/themes.mjs` defines each theme: its name and group, a one-line description, five palette colours, its
  typeface (modern themes), the `--sh-*` variables (canvas, site bar, toolbar, ordinary / active / primary / selected
  buttons, fields, frames, panel headings, tabs, menus) and any extra rules of its own (Pop Blocks colours each toolbar
  menu, Ruby draws browser-style tabs, Material You squares the active menu, and so on).
- `src/themes/skeleton.mjs` holds the rules every theme shares and builds the stylesheet. Every rule is scoped to
  `:root[data-gm-theme]`, so nothing applies under Original. The shared rules use `:where()` and so all weigh the
  same: the later rule wins (button < primary < active menu < pressed, tab < chosen tab). A theme's own rules use
  `:is()` and win over the shared ones.
- `node calculator/tools/themes/build-themes.mjs` writes `src/themes/themes.css` and `src/themes/picker.json`;
  `tools/shell_themes.py` (run by `tools/build.py`) puts them in the page. `tests/shell-themes.test.mjs` fails when the
  generated files are out of date.
- `applyView()` writes `data-gm-theme="<id>"` on `<html>` (nothing for Original), and `data-gm-tfont` while Settings ▸
  Font is the default, so a font chosen there (System, Serif, Easy-read) always wins over a theme's typeface.
- **Theme and Palette are alternatives.** A palette recolours the page's own colours and was made for the Original look
  (Night turns the page dark, High contrast makes it black and white); over a theme it would clash, for instance dark
  text on a theme's white card. So choosing a theme sets Palette back to Sendero, choosing a palette brings back
  Original, and `applyView()` ignores a saved palette while a theme is on. A line under the cards says this.

**How buttons are reached on every screen.** There are about 55 kinds of button across the screens the toolbar
opens. They are styled three ways, so no screen needs its own rules:

1. by class, for the families that have one (`mf-btn`, `mf-nav`, `tl-chip`, `tl-btn`, `cp-btn`, `rg-mbtn`, `de-task`,
   `as-run` …);
2. by state: `aria-pressed` (every toggle group), `aria-selected` (analysis tabs), `aria-current` (the toolbar menu
   you are in, the open dock tab, the selected variable). Build .140 added these attributes to the toolbar menus,
   the dock tabs, the variable list and NUM / CAT. Screen readers announce them too;
3. by the colour token in the inline style. The page writes every colour as `var(--cHEX, #HEX)` so that Settings ▸
   Palette can recolour it. A button whose background is a dark action colour is a primary button; one with a light
   background or a token border is an ordinary button. Swatches and data colours carry no token and are left alone.

**No tab moves, at any window width.** The frame is *painted, not resized*. That covers the toolbar's buttons,
the analysis tabs, the dock tabs, the regression steps and the rail. It also covers everything that sits above a
row of tabs: Settings, which opens between the toolbar and the work area, the subgroup bar above the analysis
tabs, and the head of Edit data above its tasks. There a theme changes colours, backgrounds, gradients, corners
and shadows. These parts keep the page's own typeface, size, weight, letter-spacing, capitals, padding, margins,
gaps and border widths. Borders follow one rule everywhere, on every button of every page too: a theme never adds
or removes a border. It colours the border the page already has. A line thicker than the page's is drawn 1px
wide, and where the page has no border (the regression steps) the theme's line is a ring that takes no space. The
same holds for the lines of the frame: the site bar, the title row, the toolbar box, the panels, the panel
headings, the fields and the line under the tabs. So every toolbar button and every tab is exactly its size in
Original, at exactly the same place. The toolbar and every row of tabs wrap where they do in Original, at any
window width.
`themes-audit.cjs --sweep` checks this at every width from 800 to 1500 px, with Settings closed and open, and
`tests/shell-themes.test.mjs` refuses a theme rule that sets a size or spacing on these parts, or a border width
anywhere. A theme's typeface and weight therefore show in the menus, the headings and the buttons on the analysis
pages, not on the frame. No theme sets capitals or letter-spacing on buttons (headings keep theirs): those widen a
label by up to a third, and a row of options that wraps in a narrower window would push down whatever follows it.

**Light work area in dark themes.** Midnight Lime, Neon Night, Night Studio (dark), Forest Ledger (green cloth) and
Cobalt (blue) keep the middle column, the dock, Settings and the console on a light page. Only the frame around it is
dark or coloured: the site bar, title row, toolbar and variable panel. The pages of every screen were designed for a
light background, so text stays readable everywhere, and results look exactly as in Original. Inside the light area
the theme switches to light companion colours for its buttons and tabs. (For a dark page, use Original with
Settings ▸ Palette ▸ Night.)

**Fonts.** The 15 typefaces of the modern themes (Inter, Plus Jakarta Sans, Manrope, Sora, Space Grotesk, Nunito,
Geist, Archivo, Poppins, Roboto, DM Sans, Outfit, Figtree, Lexend, Chakra Petch; Latin subsets, 471 KB) are embedded in
the page like its other fonts (`src/app/embedded/`, listed in `src/app/assets.json` and `src/theme-fonts/fonts.json`).
Nothing is downloaded, and a downloaded copy works offline with every theme. All 15 use the SIL Open Font License; the
licences are in `src/theme-fonts/`. The page grew from 7.4 to 8.1 MB.

## Adding a theme

Add an entry to `THEMES` in `src/themes/themes.mjs` (copy one that is close; every variable the shared rules use
without a fallback must be set, and the test checks this). For a new typeface, add its woff2 to `src/app/embedded/`,
`src/app/assets.json` and `src/theme-fonts/fonts.json`, with its licence. Then run
`node calculator/tools/themes/build-themes.mjs`, `python3 calculator/tools/build.py`, the unit test, and the audit
below for the new theme (`themes-audit.cjs report.json <id>`, then `--sweep`). A theme's own rules (`extra`) may
paint anything, but on the toolbar, the tabs and the frame they must not change sizes, spacing or border widths:
draw extra lines with `box-shadow` instead.

## The button audit

`node calculator/tests/themes-audit.cjs [report.json] [theme,theme,…] [--width=1440]` opens every screen the toolbar
reaches with Stata's auto data. That is every File, Tests, Charts and Data entry, the menus themselves, Console,
Settings and Help, plus a Kruskal–Wallis run with results and the console with output. On each screen it measures
every visible button in Original and then under each theme, and reports:

- **contrast**: the label against what is behind it (WCAG ratio; below 3:1 fails, below 4.5:1 is low for normal-size
  text). Every text node in the button is measured against every colour that can sit behind it: its own and its
  ancestors' backgrounds, see-through layers blended, each stop of a gradient. Lines drawn with a gradient (a 3px
  underline, a 1px margin rule) are not backgrounds. A theme is reported only where it makes a label worse than in
  Original; buttons already low in Original are listed apart;
- **covered**: something sits on the button's centre, so a click would not reach it. Only buttons wholly inside the
  window are checked, and an open menu lying over the page is not counted;
- **hidden**: the button became invisible, transparent or unclickable (buttons inside a closed section are skipped);
- **unthemed**: the button looks exactly as in Original;
- **moved**: a toolbar button or tab moved, a tab moved within its row, or a row wrapped differently;
- **resized**: a tab is not exactly (within half a pixel) the size it is in Original;
- **overflow**: the page became wider than the window;
- **error-strip**: the page's red error strip appeared while the theme changed.

The report goes to the system's temporary folder unless a path is given: run on your own data, it lists variable names,
so it does not belong in the repository.

Results of the audit for build .140 are in the section below.

## Audit results, build .151

The eight Colour & comfort themes, with their palettes on, on 143 screens at 1440 px: nothing covered, hidden, unthemed,
moved or resized, no overflow, no error strip and no page error. One label was low, the row numbers of the console's
Review list (3.85 : 1 in Original too, 3.58 in Warm Paper); they are darker now in every look. `--sweep` over the same
eight: at every width from 800 to 1500 px every toolbar button and tab is where it is in Original, with Settings open as
well. The audit now switches a theme on as Settings does, so a theme's palette is measured too.

## Audit results, build .140

The final runs checked 139 screens under all 27 themes, at 1440 × 900 and again at 1024 × 900: 3,753
screen-and-theme pairs at each width. That is 292,464 button measurements at 1440 px (10,832 buttons in the
Original look) and 278,721 at 1024 px (10,323).

| Check | 1440 px | 1024 px |
| --- | --- | --- |
| contrast below 3:1 | 0 | 0 |
| contrast below 4.5:1, worse than Original | 0 | 0 |
| covered | 0 | 0 |
| hidden or unclickable | 0 | 0 |
| unthemed | 0 | 0 |
| moved: a toolbar button or tab more than half a pixel from its place, or a row of them taller | 0 | 0 |
| resized: a tab not its size in Original | 0 | 0 |
| overflow | 0 | 0 |
| red error strip | 0 | 0 |
| page errors | 0 | 0 |
| theme lost while measuring | 0 of 3,753 | 0 of 3,753 |

`--sweep`: at every window width from 800 to 1500 px (step 10), on the start screen, with Settings open and on
a regression page, every toolbar button is on the same row and exactly as wide as in Original, and every tab is
in the same place and size, in all 27 themes. `--selftest`: all 10 cases reported.

Already below 4.5:1 in the Original look: the numbered lines of the console's Review list (3.85:1, `#8A8070` on
`#FFFEFA`). No theme changes them, since the themes leave the console alone.

**What the earlier runs found and how it was fixed**

- **Pressed and current buttons looked unpressed.** The shared rules once used `:is()`, whose weight is that of
  its heaviest selector, so a generic button rule outweighed the pressed one. The shared rules now use `:where()`
  (equal weight, the later rule wins).
- **The toolbar wrapped differently.** With their own typefaces, 11 themes made the toolbar wrap to two rows at
  1100 px. A padding trim per theme made each toolbar no wider than Original's. The run at 1024 px then showed the
  opposite: in Bold Academic and Pop Blocks the toolbar was up to 37 px narrower, so the bell stayed on the first
  row where Original wraps it to the second. Matching the total width (to 0.3 px) was not enough either. A sweep of
  every width from 800 to 1500 px found the second row starting one button earlier at 830–900 px, because a
  typeface makes some buttons wider and others narrower. The themes had also drawn two borders where a menu
  button meets its ▾ (Original shares one), given the bell the text buttons' padding, drawn Varsity's orange top
  as a real 4px border, and removed or thickened the 1px lines under the site bar and the title row, which moved
  the whole toolbar by 1–2 px. Now the toolbar and the frame are painted only (see above), and the sweep finds
  every button on the same row, at the same width and place, at every width.
- **Tab rows wrapped at a different tab at 1024 px.** On screens with a narrow middle column, the Original look
  already wraps the analysis tabs to a second row. Soft Clay's tab row did not wrap at all (`width: max-content`).
  Ruby, Letterpress, Field Notebook and Desktop Classic packed tabs closer (smaller gaps, negative margins, a
  joined tab strip), and Field Notebook drew 5px coloured tops. The themes also changed tab lettering (weight,
  letter-spacing, capitals, typeface) and border widths: the chosen dock tab lost 1px of its 2px line, and the
  regression steps gained a 1px border. Tabs are now painted only (see above); Soft Clay's tray hugs the tabs and
  wraps with them, and Field Notebook's coloured tops are drawn inside the tab.
- **With Settings open, the dock moved.** Settings opens between the toolbar and the work area, so its height
  decides where the dock and its tabs sit. Its buttons took the theme's typeface: every button was 3px shorter in
  Ruby, and narrower lettering fitted more settings to a row. The dock tabs moved 23 to 98 px, depending on the
  dataset. The crawl missed it, because by the time it reached Settings an earlier screen had folded the dock
  away; the browser test found it. Settings and the subgroup bar are now painted only, and the audit opens
  Settings over the dock first thing.
- **Two more, found when the audit began measuring every tab to half a pixel.** In the correlation matrix, the
  chosen variables' chips have no border in Original; the themes gave them one, the chips grew 2px, and the Result
  / Stata / R tabs below them moved 2px in all 27 themes. In Edit data at 1024 px, the capitals and letter-spacing
  of Swiss Grid and Field Notebook, and the wider Poppins of Coral Sunrise, made the head's buttons wrap to a second
  line, and the task tabs below moved 28px. Since then no theme adds or removes a border anywhere, and the head of
  Edit data keeps the page's lettering. The next run at 1024 px found the last one: Swiss Grid's and Field
  Notebook's capitals made the correlation matrix's options (Pearson r · Spearman ρ · Pairwise · Complete on all)
  wrap, and the Result / Stata / R tabs under them sat 76px lower. Buttons no longer take capitals or
  letter-spacing from a theme.
- **The upload screen was not themed.** The stylesheet was inside the part of the page shown only with data. It now
  sits beside the Jade shell's styles, which are always there.
- **Tabs moved by 1–2 px** in Pop Blocks (2px borders) and Letterpress (double borders). Thick and double borders
  are now drawn as a 1px border plus rings of `box-shadow`, which take no space.
- **Labels too light.** These had white on light gradients (Clay Candy, Coral Sunrise, Aurora Glass, Night Studio,
  Frosted Glass, Gradient Line) or light text on light chips (Varsity's dock tabs, the bell badge, the step numbers
  of the regression steps, codes in menus, the boxes of the regression menu, Midnight's NUM / CAT badges). Then
  colours between 3:1 and 4.5:1 for ordinary buttons: Swiss Grid's tabs and red, Bold Academic's coral, Desktop
  Classic's and Mesa's greens and terracotta, Soft Clay's selected text, Varsity's tab text, Aurora's see-through
  panels. Each was darkened or made more solid within its own colour family, so each theme keeps its look.
- **The red error strip over the console's Commands ▾ / Do-file / Run buttons.** This one was not caused by the
  themes: in Original too, changing the text size or zoom while the console was open could make the page show a
  browser notice ("ResizeObserver loop …") in its red error strip, and the strip stayed over the buttons. See
  `CONSOLE.md`, build .140.
- **Audit mistakes, fixed in the audit.** A 3px gradient underline and a 1px gradient margin rule were taken for
  backgrounds. A button in a closed "more options" section (Trends and interrupted time series) is laid out but not
  painted, and was counted as covered. Theme cards half below the window were counted as covered. One check compared
  a button with itself instead of with Original, so it could never report a button made unclickable.
  `node calculator/tests/themes-audit.cjs --selftest` now guards the audit itself (about 30 seconds). Under a real
  theme it breaks one button at a time on purpose: an unreadable or transparent label, a row that ignores clicks, a
  button left in the Original look, a box over a button, a tab pushed down, a page too wide, an error. Each check
  must report its case, and with nothing broken nothing may be reported.

The phone layout (iPhone 13) has no overflow under any theme, and the Settings cards show in two columns there.
