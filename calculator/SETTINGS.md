# Settings — builds .69, .151

**Settings ▾** opens a menu under its button (build .151), like File, Tests, Charts and Data. Until then it opened a
panel across the page, 878 px tall in a 1440 px window, with 64 controls showing at once and the page pushed down.
The menu has four parts, chosen on its left; it lies over the page, so nothing moves, and no part is taller than
364 px.

| Part | What it holds |
| --- | --- |
| **Analysis** | weight, survey design (strata · PSU), missing codes (with a tick box, *find them for me*, for the auto-screen), alpha, stars, and the language of the commands (Stata / R) |
| **Display** | font, text size, and what a new plot does |
| **Themes** | GM26 colours (13), Modern (15) and Original palettes (6), one group at a time |
| **Colour & comfort** | eight themes for colour vision and light sensitivity, and **Chart colours** |

The part used last is the one that opens next time, until the page is closed. **Escape**, a click anywhere else and the
button itself close the menu; Escape closes an open list first. In a narrow window the menu takes the window's width, and
it moves up or scrolls where large text leaves no room. The Done button and the row of chips are gone: the menu closes
like the others, and each choice shows where it is made. The button is as wide as it was, so the toolbar wraps at the
same window widths as before.

Code: `src/app/template.html` (the menu), `src/shell-themes.js` (its parts, themes and chart colours, `gmSetFit` keeps it
inside the window), `src/app/component.js` (`mkPicker`, `missAdj`, `pkRefocus`, the key and click handlers),
`tools/data_edit.py` (keeps the picker's blur in step).

## New plots (build .143)

In **Display**, **New plots** says what happens when a plot is made while the Plots pane is hidden: **Show a badge** (the
default) marks the Plots tab ("Plots · 12 1 new"), and **Open the Plots pane** brings the pane forward, as R does. On a
phone the tab always shows the badge, so a plot never covers the work. The choice is kept with the other view settings
(font, text size, palette, theme). See `PLOTS.md`.

## Themes (builds .140, .151)

**Themes** offers 28 looks for the frame around the work: **Original** (the default, the page as it has always been) with
12 more in **GM26 colours**, and 15 **Modern** designs. Clicking a card restyles the shell at once (buttons, their shading
and texture, colours, frames, tabs, menus, the variable panel), and the choice is kept when the page opens again. These
themes leave results, tables, charts and console output as they are, and no tab or toolbar button moves, at any window
width. A theme's typeface is used only while Font is the default (Sendero); a font chosen in Display always wins.

**Original palettes** (Resaca, Barro, Morado, Night, Terminal, High contrast) recolour the whole page, results included.
A palette is made for the Original look, so a theme and a palette are alternatives: choosing one takes the other away. A
line under the cards says what is on now.

## Colour & comfort (build .151)

Eight themes for people who see colours differently or whom bright pages tire. Unlike the others they also recolour the
results, so the whole page follows, and four of them bring their own chart colours:

| Theme | Made for | Charts |
| --- | --- | --- |
| Okabe–Ito | every type of colour blindness; the blue and orange many journals recommend | colour-blind safe |
| Blue & Amber | red–green colour blindness | colour-blind safe |
| Teal & Rose | blue–yellow colour blindness | colour-blind safe |
| Cividis | every type of colour blindness, and grey printing (always dark to light) | colour-blind safe |
| Greyscale | no colour needed: edges and lines do the work | greyscale |
| Soft Dim | light sensitivity, migraine, night work: no pure black or white | standard, slightly dimmed on screen |
| Warm Paper | glare and long reading by day: cream paper, brown ink | standard |
| Max Contrast | low vision: white and yellow on black, bright edges | standard |

What matters most and where you are never differ by colour alone: what is on also has an edge or a line. **Chart
colours** (Standard, Colour-blind safe, Greyscale) can be chosen on its own, with any theme; see `CHARTS.md`.

## What the audit found and what changed

| Control | Before | Now |
| --- | --- | --- |
| Weight | the list offered every variable; picking text (`grp`) set "WEIGHT: GRP" in the status bar while the weight was ignored | numeric variables only |
| Weight, strata, PSU (and every variable box in the app) | a name typed and left with **Tab** was dropped; Tab went into the suggestion list, which then closed, and the focus fell to the page | Tab takes a name typed exactly, closes the list and moves to the next box; **↓** opens the list and moves in it, **Enter** picks and returns to the box, **Escape** closes the list (a second Escape closes Settings); typing reopens the list |
| Missing codes | after **Set**, the variable list still counted the codes (codes: 300 valid · 8 levels while the tab said 291) | the variable list follows the codes (291 valid · 7 levels) |
| Missing codes → clear | a link (`href="#"`) | a button |
| α chip | "α = 0.1" | "α = 0.10" |
| Chips | Weight, α, survey design and missing codes only opened Settings (nothing happened when it was open) | each goes to its control |
| Escape | did not close Settings | closes it (after any open list) |
| Screen readers | the four boxes had no names; the toggle buttons did not say which one is on | names on the boxes (Weight variable, Survey strata, Survey PSU, Missing codes); every button group has a name and `aria-pressed` |
| Descriptives CI with a survey design | no word on strata / PSU | the note says the strata / PSU are used by regression (survey SEs) and the survey analyses, not by that CI |

Checked and working as they were: alpha (the CI switches to 90 / 99%), stars, auto-screen On / Off (with its note),
font, text size and palette (applied at once and kept when the page opens again), Stata / R (the Commands chip
switches too), Done (gone since .151), and Close dataset (asks first when there are unsaved changes; No keeps the data).

## Tests

`tests/settings-e2e.cjs` (browser checks on `tests/data/descriptives.csv`: opening the menu moves nothing, every part is
short and inside the window, every control above, the keyboard in the lists, the counts after missing codes, the CI at
α = .10, the view after reopening the page, the ways to close it, a phone with large text, Close dataset);
`tests/themes-e2e.cjs` (the cards, Colour & comfort, chart colours on the page, in a download and in the Plots pane);
`tests/shell-themes.test.mjs` (the menu's parts and groups, contrast and colour distances in the sources).
