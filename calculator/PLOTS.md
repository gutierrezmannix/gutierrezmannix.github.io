# The Plots pane (builds .143 and .144)

The **Plots** pane in the side panel keeps every graph the calculator draws, in order, wherever it was made: a
button on a tab, a Tests ▾ page, the Charts page or a command typed in the console. The graph still appears where it
was made; the pane keeps a copy, as R's Plots pane does.

## What it does

- **◀ ▶** move between plots; **See all** shows them side by side.
- Under each plot: when it was made, the tab, the subgroup if any, and **the command that draws it**, in Stata or R
  (Settings ▸ Show commands in). A plot drawn from a model shows the model's command and then its own, for example
  `regress y x1 x2` then `avplot x1`.
- **⤓ Download**: this plot as PNG or SVG, or every plot as a ZIP of PNG or SVG files, one Word file or one PDF.
- **Pin to report** adds the plot to the report; **✕** removes it from the list.

New in build .143:

- **⤢ Zoom** (or a click on the plot) opens the plot large, in its own window over the page:
  - **+** and **−** enlarge it up to 400% (the window scrolls) and **Fit** fits it again;
  - **◀ ▶**, or the arrow keys, move between plots;
  - **Esc** or **✕ Close** closes the window, and the focus returns to Zoom;
  - the command is shown under the plot.
- **↩ Go to source** opens the page that made the plot and outlines the graph there for a moment. Each plot remembers
  only what chooses its page: the tab, and on Charts the chart type, on a Tests ▾ page the page and its section, on
  the Regression page the step, on the Bivariate tab its mode. It does not change any setting of the analysis. A plot
  saved by an older build knows only its tab's name, which is enough to open the tab.
- **A badge on the Plots tab.** A plot made while the pane is hidden (the side panel closed, or Report or Help
  showing) marks the tab: "Plots · 12 **1 new**". Screen readers hear "Plots, 12 plots, 1 new". Showing the pane
  clears it. The badge is on the side panel's tabs, on its narrow rail and on a phone's bottom bar. A changed chart
  counts as new again; the same chart drawn again does not. Plots restored from a saved session are not new.
- **Settings ▸ New plots**: **Show a badge** (the default) or **Open the Plots pane**, which brings the pane forward
  on each new plot, as R does. On a phone the pane would cover the work, so there the tab always shows the badge.

## Editing a plot (build .144)

**✎ Edit**, under the plot in the pane, opens **Edit plot**: the plot on the left, changing as you edit, the code
under it, and the controls on the right (on a phone, one column, with the plot kept in view at the top).

- **Text**: the title, subtitle, x-axis title, y-axis title and note, as the plot has them. A title, subtitle or note
  the plot does not have (a model's plots have no title) is added above or below it, and the plot grows to make room.
  Emptying a box takes that text off the plot. **Other labels** lists the plot's other words (group names, legend
  entries, notes) to rename them; numbers are left alone.
- **Colours**: the colours that draw the data (bars, boxes, points, lines, slices), each with a colour picker and its
  hex code, and four palettes: **Original**, **Colour-blind safe** (Okabe and Ito's eight colours, told apart by
  readers with every common kind of colour blindness), **Viridis** and **Greys (print)**. Greys, axes and grid lines
  keep their colour. A plot whose colours show a scale of values (a map, a heat map, the correlation matrix, or any
  plot with more than 8 colours) has no palettes, which would scramble the scale: its colours change one by one, or
  on its page (↩ Go to source).
- **Background**: the plot's own, white, light grey, cream, none (see-through in an SVG; a PNG stays white) or any
  colour.
- **Letters**: the plot's own, Sans, Serif, Mono or Arial, and the text size from 80% to 150%.
- **Size for downloads**: as shown, or 3.5 in (one column of a journal page), 5 in, 6.5 in (a page) or 10 in (a
  slide). The PNG is then made at 300 dpi (6.5 in = 1950 pixels) and the SVG says its size in inches; the shape stays
  the same.
- **↶ Undo** takes back one change at a time (a word typed, or one drag of a slider or colour picker, is one change;
  Ctrl+Z works outside the text boxes). **Reset** returns to the plot as it was made, and Undo brings the edits back.
  **✓ Done** or Esc closes the window; the edits stay with the plot.

The edits go wherever the plot goes: the pane, Zoom, the thumbnails, every download (PNG, SVG, ZIP, Word, PDF), the
report (Pin to report) and the Output view, and a saved session keeps them (the Undo steps are not saved). An edited
plot is never replaced: when its page draws it again, the new drawing comes after it. The pane shows **edited** next
to the time.

### The code with the edits

The code under the plot, in the dialog and in the pane, includes the edits, in Stata or R (the dialog has its own
Stata / R switch; the pane follows Settings ▸ Show commands in).

- **Stata**: the edits become options of the graph command that drew the plot: `title()`, `subtitle()`, `xtitle()`,
  `ytitle()`, `note()` (a text with quotes in it is written in compound quotes, `` `"…"' ``); the colours as
  `"r g b"` in the option each command uses (`bar(1, color())` for `graph bar`, `box()` and `marker()` for
  `graph box`, `pie()`, `color()` for `histogram`, `lcolor()` for `kdensity` and lines, `mcolor()` for scatter plots
  and `rvfplot` / `avplot`, `plot1opts()` for `sts graph`, `marginsplot` and `xtline`, and inside each plot of a
  `twoway (…) (…)`); `graphregion(color()) plotregion(color())`; `scale()`; `xsize()` and `ysize()` in inches. A font
  adds `graph set window fontface "…"` before the command, and a size adds
  `graph export "….png", width(1950) replace` after it. An option the command already had (a `title()`) is replaced,
  not repeated. A colour no option sets (the marked points of an Influence plot) and a renamed label are written as
  comments. A plot with no Stata graph command of its own (the Regression page's coefficient plot is drawn from
  `regress`) gets the options as a comment.
- **R**: ggplot2 code gets `labs(title =, subtitle =, x =, y =, caption =)`, `theme(text = element_text(family =,
  size =), plot.background = element_rect(fill =))`, its colours (the code's own colour codes change; a colour mapped
  to a variable gets `scale_fill_manual()` or `scale_colour_manual()`; otherwise each `geom_…()` gets its `fill =` or
  `colour =`; boxes and bars with a colour each get them all) and `ggsave(…, width =, height =, units = "in",
  dpi = 300)`. Base graphics get `main =`, `sub =`, `xlab =`, `ylab =` and `col =` in the call, `par(family =, cex =,
  bg =)` around it, `mtext()` for a note and `png(…, res = 300)` … `dev.off()` for a size.

The R lines were run in R 4.3.3 with ggplot2 on made-up data: 30 combinations (ten plots, three sets of edits) ran
without an error or a warning, and the saved PNGs show the edits. The Stata options follow the Stata 19 graph
manuals; check them in your own Stata.

## Which graphs reach it

Every graph is passed to the pane when it is drawn. Build .143 connected the last ones that were not:

- the Regression page's Influence panel: `avplot`, `avplots`, `lvr2plot` and `rvfplot` with the marked rows;
- the t-tests page (Compare means): the difference and its confidence interval;
- the Charts page: the strip of answers left out of a mean score;
- the Networks tab: the network model's goodness-of-fit charts.

It also gave readable titles to the plots that showed a code name (the correlation matrix, average marginal effects,
the Text analysis charts, the network maps), and the SEM path diagram now shows the model's syntax.
`CONSOLE-COVERAGE.md` (section 5) lists every source and how it was checked.

## Tests

`NODE_PATH=$(npm root -g) node calculator/tests/plots-pane-e2e.cjs` (about a minute, made-up data, in a real browser):

- the Influence panel's three plots, compare means' difference plot and the network fit charts reach the pane,
  each with its command;
- the badge appears for a plot made while Report shows, with its spoken label, and goes when the pane shows;
- Settings ▸ New plots ▸ Open the Plots pane brings the pane forward, and Show a badge sets it back;
- Zoom: the window opens with the focus on Close, + and − change the size, ← changes the plot, Tab stays inside, and Esc
  closes and returns the focus;
- Go to source opens Charts ▸ Box plot for a box plot and Regression step 6 for an added-variable plot;
- no console errors.

`node --test calculator/tests/plot-editor.test.mjs` (the editor's core, on small made-up SVGs written like the page's
plots): which text is the title, subtitle, axis titles and note; the data colours and the background; every edit in
the SVG, an added title or note making the plot taller; Undo (typing as one step), Reset and Undo after Reset; the
palettes; and the Stata and R code for bar, box, pie, twoway, marginsplot, sts graph and rvfplot plots, ggplot2 and
base graphics, and plots with no graph command.

`NODE_PATH=$(npm root -g) node calculator/tests/plot-editor-e2e.cjs` (about a minute, made-up data, in a real browser):

- Edit opens a modal dialog with the focus on its title, and finds the histogram's title and axis titles;
- a new title (with quotes and &), x-axis title, the colour-blind-safe palette, one picked colour, Serif, light grey
  and 110% reach the preview, and the Stata code shows `title()` in compound quotes, `xtitle()`, `color("0 114 178")`,
  `graph set window fontface`, `graphregion()`, `scale(1.1)`, `xsize()`, `ysize()` and `graph export …, width(1950)`;
- the R code shows the geom's fill, `labs()`, `theme()` and `ggsave()`;
- Undo (the slider's two steps are one), Reset, Undo after Reset; Tab stays in the dialog; Esc closes it and returns
  the focus to Edit;
- the pane shows the edited plot, its code (in R too) and "edited";
- the SVG download is 6.5 in wide in the chosen letters; the PNG is 1950 pixels wide;
- a new drawing of the histogram comes after the edited one, and the next replaces that new one;
- `rvfplot` then `avplot x1` keeps the added-variable plot once (it was also kept under `rvfplot`'s name, with the
  wrong command, before build .144);
- a title and note added to the added-variable plot make it taller, and the code reads
  `avplot x1, title("…") note("…")`; Greys gives `mcolor()`;
- a saved session keeps both plots' edits, not their Undo steps;
- on a phone the dialog fills the screen without sideways scrolling, and the plot stays in view while the controls
  scroll;
- no console errors.


Build .154: a do-file or a loop with several graphs leaves all of them in the pane (the next line waits, a fifth of a
second as a rule, until the graph is kept; before, the first and the last remained), and histograms of two variables typed
one after the other are two plots. The same graph typed again with other options, and options changed on the Charts page,
still update the plot in place.
