# Settings — build .69

The Settings panel (the **Settings** button): weight, survey design (strata · PSU), missing codes, auto-screen,
alpha, stars, font, text size, palette, the language of the commands, Close dataset and Done, and the chips above
them. Code: `src/app/template.html` (the panel), `src/app/component.js` (`mkPicker`, `missAdj`, `pkRefocus`, the chips,
the key handlers), `tools/data_edit.py` (keeps the picker's blur in step).

## New plots (build .143)

Next to Show commands in, **New plots** says what happens when a plot is made while the Plots pane is hidden:
**Show a badge** (the default) marks the Plots tab ("Plots · 12 1 new"), and **Open the Plots pane** brings the pane
forward, as R does. On a phone the tab always shows the badge, so a plot never covers the work. The choice is kept
with the other view settings (font, text size, palette, theme). See `PLOTS.md`.

## Theme (build .140)

Below Font, Text size and Palette, **Theme** offers 28 looks for the frame around the work: **Original** (the default,
the page exactly as before), 15 **Modern** designs and 12 **In GM26's own colours**. Each card shows the design's name
and five colours; clicking one restyles the shell at once (buttons, their shading and texture, colours, frames, tabs,
menus, the variable panel), and the choice is kept with the other view settings when the page opens again. Results,
tables, charts and console output are never restyled, and no tab or toolbar button moves, at any window width (the
toolbar, the tabs, this Settings panel, the subgroup bar and the head of Edit data are painted, not resized, and no
theme adds or removes a border anywhere). A theme's typeface (menus,
headings, the buttons on the analysis pages) is used only while Font is the default (Sendero); a font chosen there
always wins. Theme and Palette are alternatives: a palette
(Resaca, Night, High contrast …) is made for the Original look, so choosing a theme sets Palette back to Sendero, and
choosing a palette brings back the Original look; a line under the cards says so. How the themes work, how to add one,
and the audit of every button on every screen: `THEMES.md`.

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
switches too), Done, and Close dataset (asks first when there are unsaved changes; No keeps the data).

## Tests

`tests/settings-e2e.cjs` (30 browser checks on `tests/data/descriptives.csv`: every control above, the keyboard in the
lists, the counts after missing codes, the CI at α = .10, the view after reopening the page, Close dataset).
