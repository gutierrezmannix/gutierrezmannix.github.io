# Chart directory and dedicated workspaces

> Since build 2026-11-01.53 every chart page is drawn by the chart builder: one look, a gallery by question and a
> Customize panel (names, values, colors, axes) under each chart. See [CHART-BUILDER.md](CHART-BUILDER.md).

Build 2026-10-24.24 adds eight chart families and 37 individual chart pages.
The Charts button opens the directory; its caret opens category disclosures. Each
leaf opens a page without the previous chart-type switching strip. Native buttons,
details disclosures, labels, focus outlines and an accessible SVG description support
keyboard, touch and screen-reader navigation. Existing histogram, box/bar/scatter,
grouped box, percentage stack, timeline, scatter matrix and world-map renderers remain.

New renderers cover grouped/count stacks, Likert responses, pies/donuts, density and
violin plots, plain/smoothed scatters, hexbins, correlation/general heatmaps, group mean
and proportion intervals, dumbbell/slope/paired changes, multi-series/panel timelines,
model estimates and survival curves. Options include small multiples with shared or
independent scales, labels, titles, font size, filled-mark patterns, automatic/manual
axis ranges, PNG/SVG downloads, full chart-table copy and existing plot history/report
exports. Per-page configuration, including uploaded boundaries, is saved in sessions.

## Chart colours (build .151)

**Settings ▾ ▸ Colour & comfort ▸ Chart colours** sets the colours of every chart in the program, wherever it is drawn
(Tests, Regression, Time series, Networks, Text analysis, Predict, Charts, maps):

- **Standard**: GM26's own colours, as before.
- **Colour-blind safe**: Okabe and Ito's set (blue, orange, sky blue, vermillion …). The first five standard colours are
  hard to tell apart for some readers (green and brown-grey are 4 apart in CIEDE2000 under red–green colour blindness,
  below what the eye separates easily); in this set no two of the first five are closer than 10 under any kind of colour
  blindness. A green–rust scale (a map, a heat map) becomes a blue–rust one.
- **Greyscale**: greys of clearly different lightness, for printing. The correlation matrix turns grey as well; a grey
  scale cannot show the sign of a correlation, so read it from the number in the cell.

The page repaints each chart after drawing it (`gmChartPass` in `src/shell-themes.js`), so PNG and SVG downloads, *Pin to
report*, *Copy for Word* and the Plots pane carry the same colours, and a chart already in the pane is replaced by its
new version instead of being kept twice (unless it was edited there). White labels on a bar turn dark where the new colour
is light. What is chosen for one chart wins and is left alone: a palette or a group's colour under **Customize ▸ Colors**,
a map's colour scheme, or a **Plot color** chosen on the page. Four of the Colour & comfort themes and Greyscale bring
their own choice until one is made here.

## Calculation scope

- Filters and missing-code rules use the calculator's existing aligned data arrays.
  Complete rows and exclusions are reported. Positive finite weights are used for
  descriptive counts, means and densities. Mean/proportion confidence intervals,
  paired plots and survival curves explicitly require unweighted data.
- Mean intervals use Student t; proportion intervals use Wilson score. The confidence
  level comes from Settings. Weight normalization does not change pie percentages.
- Pie percentages exclude missing categories unless explicitly included; optional
  Other combines slices below a percentage threshold. Response-stack percentages use
  the total within each X category. Likert response order is explicit and validated;
  an optional neutral category is centered on zero.
- Density (build .146) is Stata's kdensity: the Epanechnikov kernel unless another of
  Stata's eight is chosen, and Stata's half-width 0.9 × min(SD, IQR/1.349) × n^(-1/5)
  unless one is typed. One variable: min(N, 50) points from the minimum − h to the
  maximum + h, with an optional normal density at the same points; by group: 300 points
  over each group's range, as twoway kdensity. The violin plot keeps a Gaussian kernel
  with bandwidth 1.06 × SD × effective N^(-1/5) (over 20,000 rows per group, a 2,048-bin
  weighted approximation), drawn within the observed limits.
- Scatter points are capped at 4,000 per group, violin points at 400 per group and
  paired lines at 2,000. Ranges and summaries still use all complete observations.
  The smoother (build .146) is Stata's lowess: a running least-squares line with
  tricube weights, bandwidth 0.8 unless set, no robustness steps; weights are not used.
- Histogram bars (build .146) follow Stata's histogram: min(√N, 10·log10 N) bars from
  the smallest value, a bar per value for whole numbers spanning 30 or fewer (discrete),
  or the number, width and start given; a value on an edge counts in the bar to its
  right. The normal and kernel density curves over the bars are scaled to the bars.
- Normal quantile and probability plots (qnorm, pnorm) use i/(N+1); the autocorrelation
  plots (ac, pac) use corrgram's numbers with Bartlett's and ±z/√n bands (build .146).
- Timeline values are group/time means. Connecting observed times is a visual guide,
  not an estimate of values in missing periods. Additional outcomes retain separate
  denominators; included observation-series pairs are labeled accordingly.
- Kaplan–Meier supports right censoring and entry at time zero. At tied times, events
  use the full pre-event risk set before censoring. Censor ticks are drawn. The table
  includes pointwise 95% Greenwood normal intervals, clipped to [0,1]. It does not
  support delayed entry, competing risks, survey weights or a log-rank test.
- Coefficients can reuse the current fitted regression; predictions/interactions can
  reuse its last generated margins, checked against current data and specification.
  Model comparisons use models added to the regression table, from one model family.
  All model-result pages also accept estimate/lower/upper columns, with optional
  groups. Event-study, marginal-effect and conjoint pages display supplied results;
  they do not add new causal/conjoint estimators. Imported confidence levels/units
  must be compatible. These pages never infer uncertainty from the spread of estimates.
- Subnational maps require user-supplied GeoJSON Polygon/MultiPolygon boundaries and
  a unique identifier property. Matched means, unmatched areas and unmatched dataset
  identifiers are reported. Rendering is planar, without automatic reprojection or
  remote boundary downloads. The existing world-country map remains available.
- Category and facet limits fail explicitly rather than silently drop groups.
  Table previews show 500 rows; Copy includes all table rows.

## Sources

- https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm
- https://stat.ethz.ch/R-manual/R-patched/library/stats/html/bandwidth.html
- https://www.stata.com/manuals14/st.pdf
- https://www.stata.com/features/overview/margins-plots/

## Build and validation

```
python3 calculator/tools/build.py
node calculator/tests/chart-suite.test.mjs
```

The deterministic builder embeds the engine, component and CSS sources into the same
self-contained HTML. Tests cover all dedicated pages, numeric interval references,
tied censor/event handling, denominators, filters, complete pairs, invalid bounds,
GeoJSON joins, 200,000-row hexbin/manual ranges, safe SVG labels and chart navigation.
The previous regression, t-test, network, time-series, browse, Help and output-order
checks remain part of validation.
