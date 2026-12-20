# The Plots pane (build .143)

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
