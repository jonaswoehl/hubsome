import type { Chart, ChartDataset, ScriptableContext, TooltipModel } from "chart.js";

/** the colors of a line and of the area below it, from its top to its end */
type SeriesColor = { line: string; fill: string[] };

/**
 * draws the chart into the current section - gives the function that reads the measurements again and the one that
 * removes the chart, null if the page has no section (or chart.js could not be loaded)
 */
function createResourceUsageChart(): { section: HTMLElement; update: () => void; destroy: () => void } | null {
    const section = document.querySelector<HTMLElement>("#resource-usage-chart");
    const container = section?.querySelector<HTMLElement>(".dashboard-chart-canvas");
    const tooltip = container?.querySelector<HTMLElement>(".dashboard-chart-tooltip");
    if (!section || !container || !tooltip || !window.Chart) {
        return null;
    }
    const percent = new Intl.NumberFormat(container.dataset.locale || undefined, { maximumFractionDigits: 1 });
    const toText = (value: unknown) => value === null || value === undefined ? "–" : `${percent.format(Number(value))} %`;

    // the colors are the semantic ones of the backend - resolved by the browser on a probe element (they hold var() and
    // light-dark(), which a canvas can not parse), with an opacity of its own
    const probe = document.createElement("span");
    probe.hidden = true;
    container.append(probe);
    const read = (name: string, opacity: number = 1): string => {
        probe.style.color = `rgb(from var(${name}) r g b / ${opacity})`;
        return getComputedStyle(probe).color;
    };
    const readSeries = (name: string): SeriesColor => ({ line: read(name), fill: [0.35, 0.14, 0].map((opacity) => read(name, opacity)) });
    const color = {
        cpu: readSeries("--chart-cpu"),
        ram: readSeries("--chart-ram"),
        grid: read("--chart-grid"),
        base: read("--chart-base"),
        text: read("--chart-text"),
        textStrong: read("--chart-text-strong"),
        pointBorder: read("--chart-point-border")
    };
    probe.style.fontFamily = "var(--chart-font)";
    const font = getComputedStyle(probe).fontFamily;
    probe.remove();

    // strong right under the highest point of the line, fading out towards the x axis - like the dashboard
    const fill = (series: SeriesColor) => ({ chart, datasetIndex }: ScriptableContext<"line">) => {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea) {
            return "transparent";
        }
        const peak = Math.max(0, ...chart.data.datasets[datasetIndex]!.data as number[]);
        const top = Math.max(chartArea.top, Math.min(scales.y!.getPixelForValue(peak), chartArea.bottom - 1));
        const gradient = ctx.createLinearGradient(0, top, 0, chartArea.bottom);
        [0, 0.45, 1].forEach((stop, index) => gradient.addColorStop(stop, series.fill[index]!));
        return gradient;
    };
    const getLast = (context: { chart: Chart }) => context.chart.data.labels!.length - 1;
    const toDataset = (id: string, label: string, series: SeriesColor): ChartDataset<"line", (number | null)[]> => ({
        id,
        label,
        data: [],
        cubicInterpolationMode: "monotone",
        spanGaps: true,
        borderWidth: 2,
        borderColor: series.line,
        backgroundColor: fill(series),
        fill: "origin",
        // only the latest measurement is marked
        pointRadius: (context) => context.dataIndex === getLast(context) ? 4 : 0,
        pointBackgroundColor: series.line,
        pointBorderColor: series.line,
        pointHoverRadius: 5,
        pointHoverBorderWidth: 2,
        pointHoverBorderColor: color.pointBorder
    });

    function renderTooltip({ chart, tooltip: state }: { chart: Chart; tooltip: TooltipModel<"line"> }) {
        if (state.opacity === 0 || !state.dataPoints?.length) {
            tooltip!.hidden = true;
            return;
        }
        const title = document.createElement("div");
        title.className = "dashboard-chart-tooltip-title";
        title.textContent = state.dataPoints[0]!.label;
        tooltip!.replaceChildren(title, ...state.dataPoints.map(({ dataset, raw }) => {
            const row = document.createElement("div");
            row.className = "dashboard-chart-tooltip-row";
            row.style.setProperty("--swatch", dataset.borderColor as string);
            const name = document.createElement("span");
            name.textContent = dataset.label ?? "";
            const figure = document.createElement("strong");
            figure.textContent = toText(raw);
            row.append(name, figure);
            return row;
        }));
        tooltip!.hidden = false;
        // above the highest point, kept within the chart so it is not cut off at the edges
        const top = Math.min(...state.dataPoints.map(({ element }) => element.y));
        const half = tooltip!.offsetWidth / 2;
        tooltip!.style.left = `${Math.min(Math.max(state.caretX, half), chart.width - half)}px`;
        tooltip!.style.top = `${Math.max(top, tooltip!.offsetHeight + 12)}px`;
    }

    const chart = new window.Chart(container.querySelector("canvas")!, {
        type: "line",
        data: {
            labels: [] as string[],
            datasets: [toDataset("cpu", "CPU", color.cpu), toDataset("ram", "RAM", color.ram)]
        },
        options: {
            maintainAspectRatio: false,
            animation: false,
            layout: { padding: { top: 8, right: 8 } },
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false, external: renderTooltip }
            },
            scales: {
                x: {
                    grid: { display: false },
                    border: { display: true, color: color.base },
                    ticks: {
                        autoSkip: false,
                        maxRotation: 0,
                        padding: 12,
                        color: (context) => context.index === getLast(context) ? color.textStrong : color.text,
                        font: (context) => ({ family: font, size: 12, weight: context.index === getLast(context) ? "700" : "400" }),
                        // every sixth measurement, counted back from the last
                        callback: function (value, index) {
                            const last = this.chart.data.labels!.length - 1;
                            if (index === last) {
                                return container.dataset.termNow;
                            }
                            return (last - index) % 6 === 0 ? this.chart.data.labels![index] as string : "";
                        }
                    }
                },
                y: {
                    min: 0,
                    // a process that keeps several cores busy is above 100 %
                    suggestedMax: 100,
                    grid: { color: color.grid, drawTicks: false },
                    border: { display: false, dash: [4, 4] },
                    ticks: {
                        maxTicksLimit: 5,
                        padding: 12,
                        color: color.text,
                        font: { family: font, size: 12 },
                        callback: (value) => `${value} %`
                    }
                }
            }
        }
    });

    // reads the measurements of the current .data element - after each refresh it is a new one
    function update() {
        const entries = Array.from(section!.querySelectorAll<HTMLElement>(".data [data-label]"));
        const toNumber = (value: string | undefined) => {
            const number = Number.parseFloat(value ?? "");
            return Number.isFinite(number) ? number : null;
        };
        chart.data.labels = entries.map((item) => item.dataset.label ?? "");
        for (const dataset of chart.data.datasets) {
            dataset.data = entries.map((item) => toNumber(item.dataset[dataset.id!]));
            section!.querySelector(`[data-dataset="${dataset.id}"] .dashboard-legend-count`)!.textContent = toText(dataset.data.at(-1));
        }
        chart.update();
    }

    section.querySelectorAll<HTMLButtonElement>("button[data-dataset]").forEach((button) => {
        button.addEventListener("click", () => {
            const index = chart.data.datasets.findIndex((dataset) => dataset.id === button.dataset.dataset);
            const visible = !chart.isDatasetVisible(index);
            chart.setDatasetVisibility(index, visible);
            button.classList.toggle("hidden", !visible);
            button.setAttribute("aria-pressed", String(visible));
            chart.update();
        });
    });

    update();
    return { section, update, destroy: () => chart.destroy() };
}

(function () {
    let current = createResourceUsageChart();

    // a refresh replaces the measurements each second. one of the whole page (e.g. when the browser reports another
    // time zone) replaces the section as well, without running its scripts - so the chart is drawn anew then
    function refresh() {
        if (current?.section.isConnected) {
            current.update();
            return;
        }
        current?.destroy();
        current = createResourceUsageChart();
    }
    function registerRefresh() {
        window.hubsome?.on("refresh", refresh);
        refresh();
    }
    if (window.hubsome) {
        registerRefresh();
    } else {
        document.addEventListener("DOMContentLoaded", registerRefresh, { once: true });
    }
})();
