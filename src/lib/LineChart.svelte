<!--
  @component

  A responsive Chart.js line chart for time-series data with configurable axes,
  optional shaded phase regions, a delayed loading spinner, and a comparison mode
  that overlays the first/last run as dashed reference lines. See [[SimChart]]
  for a simpler new-vs-old simulation chart.

  ### Props

  - `data: ChartData`
    Chart.js line-chart data (labels + datasets).
  - `yMin?: number`, `yMax?: number`, `xMin?: number`, `xMax?: number`
    Axis bounds (`yMin` defaults to `0`).
  - `phases?: PhaseRegion[]`
    Background shaded regions (`{ start, end, color, label? }`).
  - `xScale?`, `yScale?: "linear" | "logarithmic" | "category" | "time" | "timeseries"`
    Axis scale types. Default `"linear"`.
  - `xLabel?: string`, `yLabel?: string`
    Axis titles.
  - `loading?: boolean`
    Show the loading spinner. Defaults to `true`.
  - `loadingDelay?: number`
    Delay (ms) before the spinner appears. Defaults to `500`.
  - `lineDisplay?: "current" | "last" | "first"`
    Comparison mode — overlay the first/last datasets as dashed references.
    Defaults to `"current"`.
  - `styleVars?: { chartHeight?: string }`
    Override the chart container height via CSS custom property.

  ### Example

  ```svelte
  <LineChart {data} yLabel="Concentration" loading={isRunning} />
  ```

  ### Known issue: jumpy/redrawing charts under fast, repeated `data` updates

  For a consumer that reassigns `data` frequently (e.g. once per progress tick
  of a running fit, several times a second) with `lineDisplay` left at its
  default `"current"`, this component currently looks broken: the chart visibly
  jumps or appears to fully redraw on every update instead of smoothly moving.
  Two distinct causes, both already understood and fixed once (see
  `pages/mxl-web/src/lib/LineChart.svelte`, a local fork used by `Fit.svelte`
  for exactly this reason — reapply from there rather than re-deriving):

  1. **The mount attachment (`myChart`) reads `data` directly**, so every new
     `data` reference re-runs the whole attachment — `chart.destroy()` +
     `new Chart(...)` — instead of just updating. Fix: read `data` via
     `untrack()` in the attachment so it only fires once (plus on genuine
     structural prop changes like `xScale`/`phases`), and let the `$effect`
     below own all `data`-driven updates.
  2. Even with (1) fixed, calling `chart.update()` (default tweened animation)
     on every tick still looks jumpy: Chart.js restarts its animation clock on
     every `update()` call
     ([chartjs/Chart.js#6104](https://github.com/chartjs/Chart.js/issues/6104)),
     so updates arriving faster than the animation duration keep interrupting
     each other and points visibly snap back mid-tween. Fix: call
     `chart.update("none")` for the `"current"`-mode branch too (the
     `lineDisplay !== "current"` branch already does this).

  Neither fix has been applied here yet — deliberately scoped to mxl-web only
  until proven safe for every consumer of this shared component (see the fork's
  own header comment for the reasoning).
-->
<script lang="ts">
  import { chartTheme, readChartTheme, type ChartTheme } from "./chartTheme";
  import { toStyleString } from "./utils";
  import Chart, { type ChartData } from "chart.js/auto";
  import type { Attachment } from "svelte/attachments";

  export interface PhaseRegion {
    start: number;
    end: number;
    color: string;
    label?: string;
  }

  type DS = Record<string, unknown>;

  let {
    data,
    yMin = 0,
    xMin = undefined,
    xMax = undefined,
    yMax = undefined,
    phases = [],
    xScale = "linear",
    yScale = "linear",
    xLabel = "Time / unit",
    yLabel = "Amount / unit",
    loading = true,
    loadingDelay = 500,
    lineDisplay = "current",
    styleVars = {},
  }: {
    data: ChartData;
    yMax?: number;
    yMin?: number;
    xMin?: number;
    xMax?: number;
    phases?: PhaseRegion[];
    xScale?: "linear" | "logarithmic" | "category" | "time" | "timeseries";
    yScale?: "linear" | "logarithmic" | "category" | "time" | "timeseries";
    xLabel?: string;
    yLabel?: string;
    loading?: boolean;
    loadingDelay?: number;
    lineDisplay?: "current" | "last" | "first";
    styleVars?: {
      chartHeight?: string;
    };
  } = $props();

  // svelte-ignore state_referenced_locally
  let showLoadingSpinner = $state(loading);
  let loadingTimeout: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    if (loading) {
      loadingTimeout = setTimeout(() => {
        showLoadingSpinner = true;
      }, loadingDelay);
    } else {
      if (loadingTimeout !== null) {
        clearTimeout(loadingTimeout);
      }
      showLoadingSpinner = false;
    }
  });

  let chartInstance = $state<Chart | null>(null);
  let theme: ChartTheme;
  let firstDatasets: ChartData["datasets"] | null = null;
  let lastDatasets: ChartData["datasets"] | null = null;

  let cssVars = $derived({
    ...(styleVars.chartHeight
      ? { "--line-chart-height": styleVars.chartHeight }
      : {}),
  });

  // `lineDisplay === "current"` (the default) is skipped here and falls
  // through to the mount attachment below re-running on every `data` change
  // instead — which destroys and recreates the whole Chart.js instance. Fine
  // for occasional updates, but see the "Known issue" section in this file's
  // top docstring if a consumer needs to reassign `data` frequently (e.g.
  // several times a second, as a running fit's progress callback does) —
  // that destroy/recreate plus `chart.update()`'s tweened-animation restart
  // (Chart.js#6104) is what makes fast updates look jumpy, and the fix is
  // already implemented in `pages/mxl-web/src/lib/LineChart.svelte`.
  $effect(() => {
    const ch = chartInstance;
    if (!ch || lineDisplay === "current") return;

    const newDatasets = $state.snapshot(data.datasets) as ChartData["datasets"];
    const newLabels = data.labels;

    const snapshotCurrent = () =>
      (ch.data.datasets as unknown as DS[]).map((ds) => ({
        ...ds,
      })) as unknown as ChartData["datasets"];

    if (firstDatasets === null) {
      firstDatasets = snapshotCurrent();
      lastDatasets = firstDatasets;
      return;
    }

    const referenceDatasets =
      lineDisplay === "first" ? firstDatasets : lastDatasets!;

    const coloredNewDatasets = newDatasets.map((ds, i) => {
      const ref = referenceDatasets[i] as unknown as DS;
      return {
        ...(ds as unknown as DS),
        borderColor: ref?.borderColor,
        backgroundColor: ref?.backgroundColor,
      };
    });

    const dashedDatasets = referenceDatasets.map((ds) => ({
      ...(ds as unknown as DS),
      borderDash: [6, 4],
      label: "",
    }));

    ch.data.labels = newLabels as ChartData["labels"];
    ch.data.datasets = [
      ...coloredNewDatasets,
      ...dashedDatasets,
    ] as unknown as ChartData["datasets"];
    ch.update("none");

    lastDatasets = coloredNewDatasets as unknown as ChartData["datasets"];
  });

  const phaseShadingPlugin = {
    id: "phaseShading",
    beforeDraw(ch: Chart) {
      if (!phases.length) return;
      const { ctx, chartArea, scales } = ch;
      if (!chartArea || !scales.x) return;
      const { left, right, top, bottom } = chartArea;
      const height = bottom - top;

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, right - left, height);
      ctx.clip();

      for (const phase of phases) {
        const xStart = Math.max(scales.x.getPixelForValue(phase.start), left);
        const xEnd = Math.min(scales.x.getPixelForValue(phase.end), right);
        if (xEnd <= xStart) continue;

        ctx.fillStyle = phase.color;
        ctx.fillRect(xStart, top, xEnd - xStart, height);

        if (phase.label && phase.end > phase.start) {
          const midX = (xStart + xEnd) / 2;
          ctx.fillStyle = theme.label;
          ctx.font = "11px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(phase.label, midX, top + 14);
        }
      }

      ctx.restore();
    },
  };

  // Reads `data` directly (tracked), so under Svelte 5 attachment semantics
  // this whole body — including `chart.destroy()` in the cleanup below —
  // re-runs on every new `data` reference, not just on mount. See the "Known
  // issue" note in this file's top docstring: wrapping this read in
  // `untrack()` and moving update handling into the `$effect` above (for
  // `lineDisplay === "current"` too) is the fix, already applied in
  // `pages/mxl-web/src/lib/LineChart.svelte`.
  const myChart: Attachment = (canvas) => {
    theme = readChartTheme(canvas);
    const chart = new Chart(canvas as HTMLCanvasElement, {
      type: "line",
      plugins: [
        chartTheme(theme, (next) => {
          theme = next;
        }),
        phaseShadingPlugin,
      ],
      data: $state.snapshot(data) as ChartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          // @ts-expect-error chart.js scale config type is narrower than the dynamic scale value
          x: {
            type: xScale,
            min: xMin,
            max: xMax,
            title: { display: true, text: xLabel },
            ticks: {
              format: { maximumFractionDigits: 2, maximumSignificantDigits: 2 },
            },
          },
          // @ts-expect-error chart.js scale config type is narrower than the dynamic scale value
          y: {
            type: yScale,
            beginAtZero: true,
            min: yMin,
            max: yMax,
            title: { display: true, text: yLabel },
            ticks: {
              format: { maximumFractionDigits: 2, maximumSignificantDigits: 2 },
            },
          },
        },
        plugins: {
          legend: {
            labels: { filter: (item) => item.text !== "" },
          },
        },
        elements: { point: { radius: 0 } },
      },
    });

    chartInstance = chart;
    return () => {
      chart.destroy();
      chartInstance = null;
    };
  };
</script>

<div
  class="chart-container"
  style={toStyleString(cssVars)}
>
  {#if showLoadingSpinner}
    <div class="loading-container">
      <div class="spinner"></div>
      <p>Loading chart...</p>
    </div>
  {:else}
    <canvas {@attach myChart}></canvas>
  {/if}
</div>

<style>
  .chart-container {
    --line-chart-height: 300px;
    width: 100%;
    height: var(--line-chart-height);

    @media (min-width: 640px) {
      --line-chart-height: 400px;
    }
  }

  canvas {
    max-width: 100%;
    max-height: 100%;
  }

  .loading-container {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 1rem;
    height: 100%;
  }

  .loading-container p {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.95rem;
  }

  .spinner {
    animation: spin 1s linear infinite;
    border: 3px solid var(--color-overlay);
    border-top-color: currentColor;
    border-radius: var(--radius-full);
    width: 40px;
    height: 40px;

    @media (prefers-reduced-motion: reduce) {
      animation-duration: 6s;
    }
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
