import type { Chart, ChartDataset, Plugin, ScriptableContext, TooltipModel } from "chart.js";

/** the days (or weeks) of the chart, as the view gives them in `data-chart` */
type ChartData = {
    unit: "day" | "week";
    label: string[];
    range: string[];
    signin_user: number[];
    signin_member: number[];
    signup: number[];
    change: number[];
    change_by: Record<string, number>[];
    publication: { title: string }[][];
    previous?: { signin: number[] } | null;
};

(function () {
    const container = document.querySelector<HTMLElement>(".dashboard-chart-canvas");
    const canvas = container?.querySelector("canvas");
    const tooltip = container?.querySelector<HTMLElement>(".dashboard-chart-tooltip");
    const legend = document.querySelector(".dashboard-legend");
    if (!container || !canvas || !tooltip || !window.Chart) {
        return;
    }
    const data = JSON.parse(container.dataset.chart!) as ChartData;
    const term = container.dataset;
    const last = data.label.length - 1;

    // the custom properties hold var() and relative colors, which a canvas can not parse - so they are
    // resolved by the browser on a probe element and normalized by a canvas to #rrggbb or rgba()
    const probe = document.createElement("span");
    probe.hidden = true;
    container.append(probe);
    const normalizer = document.createElement("canvas").getContext("2d")!;
    const read = (name: string): string => {
        probe.style.color = getComputedStyle(container).getPropertyValue(name).trim();
        normalizer.fillStyle = "#000";
        normalizer.fillStyle = getComputedStyle(probe).color;
        return normalizer.fillStyle as string;
    };
    const alpha = (value: string, opacity: number): string => {
        const hex = value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        const [r, g, b] = hex
            ? hex.slice(1).map((part) => parseInt(part, 16))
            : value.match(/[\d.]+/g)!.map(Number);
        return `rgba(${r}, ${g}, ${b}, ${opacity})`;
    };
    const color = {
        signinUser: read("--chart-signin-user"),
        signinMember: read("--chart-signin-member"),
        signup: read("--chart-signup"),
        change: read("--chart-change"),
        previous: read("--chart-previous"),
        publication: read("--chart-publication"),
        grid: read("--chart-grid"),
        base: read("--chart-base"),
        text: read("--chart-text"),
        textStrong: read("--chart-text-strong"),
        pointBorder: read("--chart-point-border")
    };
    probe.style.fontFamily = getComputedStyle(container).getPropertyValue("--chart-font").trim();
    const font = getComputedStyle(probe).fontFamily;
    probe.remove();

    // strong right under the highest point of the line, fading out towards the x axis - the gradient
    // starts at the peak of the dataset, not at the top of the chart area
    function fill(base: string, opacity: number) {
        return function ({ chart, datasetIndex }: ScriptableContext<"line">) {
            const { ctx, chartArea, scales } = chart;
            if (!chartArea) {
                return "transparent";
            }
            const peak = Math.max(0, ...chart.data.datasets[datasetIndex]!.data as number[]);
            const top = Math.min(scales.y!.getPixelForValue(peak), chartArea.bottom - 1);
            const gradient = ctx.createLinearGradient(0, top, 0, chartArea.bottom);
            gradient.addColorStop(0, alpha(base, opacity));
            gradient.addColorStop(0.45, alpha(base, opacity * 0.4));
            gradient.addColorStop(1, alpha(base, 0));
            return gradient;
        };
    }

    const line: Partial<ChartDataset<"line", number[]>> = { tension: 0.45, cubicInterpolationMode: "monotone", pointRadius: 0, pointHoverRadius: 0 };
    const datasets: ChartDataset<"line", number[]>[] = [
        {
            ...line,
            id: "signin-user",
            data: data.signin_user,
            borderColor: color.signinUser,
            backgroundColor: fill(color.signinUser, 0.35),
            borderWidth: 2.5,
            fill: "origin",
            // only today is marked
            pointRadius: data.label.map((_, index) => index === last ? 4.5 : 0),
            pointBackgroundColor: color.signinUser,
            pointBorderColor: color.signinUser,
            pointHoverRadius: 5,
            pointHoverBorderWidth: 2,
            pointHoverBorderColor: color.pointBorder
        },
        {
            ...line,
            id: "signin-member",
            data: data.signin_member,
            borderColor: color.signinMember,
            backgroundColor: fill(color.signinMember, 0.2),
            borderWidth: 2,
            fill: "origin"
        },
        {
            ...line,
            id: "signup",
            data: data.signup,
            borderColor: color.signup,
            borderDash: [2, 4],
            borderWidth: 2,
            borderCapStyle: "round",
            fill: false
        },
        {
            ...line,
            id: "change",
            data: data.change,
            borderColor: color.change,
            backgroundColor: fill(color.change, 0.12),
            borderDash: [5, 5],
            borderWidth: 1.75,
            fill: "origin"
        }
    ];
    if (data.previous) {
        datasets.push({
            ...line,
            id: "previous",
            data: data.previous.signin,
            borderColor: color.previous,
            borderDash: [3, 3],
            borderWidth: 1.5,
            fill: false
        });
    }

    // the publications of pages and posts: a dot on the x axis below the day (or week) they went live
    const publicationPlugin: Plugin<"line"> = {
        id: "publication",
        afterDatasetsDraw(chart) {
            const { ctx, chartArea, scales } = chart;
            ctx.save();
            data.publication.forEach((entry, index) => {
                if (!entry.length) {
                    return;
                }
                const x = scales.x!.getPixelForValue(index);
                ctx.beginPath();
                ctx.arc(x, chartArea.bottom, 4, 0, Math.PI * 2);
                ctx.fillStyle = color.publication;
                ctx.strokeStyle = color.pointBorder;
                ctx.lineWidth = 2;
                ctx.fill();
                ctx.stroke();
            });
            ctx.restore();
        }
    };

    const row = (label: string | undefined, value: number | undefined, swatch?: string) => {
        const element = document.createElement("div");
        element.className = "dashboard-chart-tooltip-row";
        if (swatch) {
            element.style.setProperty("--swatch", swatch);
        }
        const name = document.createElement("span");
        name.textContent = label ?? "";
        const figure = document.createElement("strong");
        figure.textContent = String(value);
        element.append(name, figure);
        return element;
    };

    function renderTooltip({ chart, tooltip: state }: { chart: Chart; tooltip: TooltipModel<"line"> }) {
        if (state.opacity === 0 || !state.dataPoints?.length) {
            tooltip!.hidden = true;
            return;
        }
        const index = state.dataPoints[0]!.dataIndex;
        const visible = (id: string) => {
            const datasetIndex = datasets.findIndex((dataset) => dataset.id === id);
            return datasetIndex !== -1 && chart.isDatasetVisible(datasetIndex);
        };
        const title = document.createElement("div");
        title.className = "dashboard-chart-tooltip-title";
        title.textContent = index === last
            ? `${data.unit === "week" ? term.termWeek : term.termToday} - ${data.range[index]}`
            : data.range[index] ?? "";
        const content: HTMLElement[] = [title];
        if (visible("signin-user")) {
            content.push(row(term.termSigninUser, data.signin_user[index], color.signinUser));
        }
        if (visible("signin-member")) {
            content.push(row(term.termSigninMember, data.signin_member[index], color.signinMember));
        }
        if (visible("signup")) {
            content.push(row(term.termSignup, data.signup[index], color.signup));
        }
        if (visible("change")) {
            content.push(row(term.termChange, data.change[index], color.change));
            // the changes broken down by resource, the ones without any are left out
            const by = data.change_by[index]!;
            const detail = ["page", "post", "article", "other"]
                .filter((group) => by[group]! > 0)
                .map((group) => `${by[group]} ${term["term" + group[0]!.toUpperCase() + group.slice(1)]}`);
            if (detail.length) {
                const element = document.createElement("small");
                element.textContent = detail.join(" - ");
                content.push(element);
            }
        }
        if (data.previous && visible("previous")) {
            content.push(row(term.termPrevious, data.previous.signin[index], color.previous));
        }
        if (data.publication[index]!.length) {
            const element = document.createElement("small");
            element.className = "dashboard-chart-tooltip-publication";
            element.textContent = `${term.termPublished}: ${data.publication[index]!.map((entry) => entry.title).join(", ")}`;
            content.push(element);
        }
        tooltip!.replaceChildren(...content);
        tooltip!.hidden = false;
        // above the highest visible point, kept within the chart so it is not cut off at the edges
        const top = Math.min(...chart.data.datasets
            .map((_, datasetIndex) => chart.isDatasetVisible(datasetIndex) ? chart.getDatasetMeta(datasetIndex).data[index]?.y : undefined)
            .filter((value): value is number => value !== undefined), chart.chartArea.bottom);
        const half = tooltip!.offsetWidth / 2;
        const left = Math.min(Math.max(state.caretX, half), chart.width - half);
        tooltip!.style.left = `${left}px`;
        tooltip!.style.top = `${Math.max(top, tooltip!.offsetHeight + 12)}px`;
    }

    const chart = new window.Chart(canvas, {
        type: "line",
        data: { labels: data.label, datasets },
        plugins: [publicationPlugin],
        options: {
            maintainAspectRatio: false,
            animation: { duration: 600 },
            layout: { padding: { top: 24 } },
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
                        padding: 16,
                        color: (context) => context.index === last ? color.textStrong : color.text,
                        font: (context) => ({
                            family: font,
                            size: 12,
                            weight: context.index === last ? "700" : "400"
                        }),
                        // every day of a week, every fifth day of a month, every second week - counted back from the last
                        callback: (value, index) => {
                            if (index === last) {
                                return data.unit === "week" ? term.termWeek : term.termToday;
                            }
                            const step = data.unit === "week" ? 2 : data.label.length > 10 ? 5 : 1;
                            return (last - index) % step === 0 ? data.label[index] : "";
                        }
                    }
                },
                y: {
                    beginAtZero: true,
                    grace: "15%",
                    grid: { color: color.grid, drawTicks: false },
                    border: { display: false, dash: [4, 4] },
                    ticks: { display: false, precision: 0, maxTicksLimit: 4 }
                }
            }
        }
    });

    legend?.querySelectorAll<HTMLButtonElement>("button[data-dataset]").forEach((button) => {
        button.addEventListener("click", () => {
            const datasetIndex = chart.data.datasets.findIndex((dataset) => dataset.id === button.dataset.dataset);
            if (datasetIndex === -1) {
                return;
            }
            const visible = !chart.isDatasetVisible(datasetIndex);
            chart.setDatasetVisibility(datasetIndex, visible);
            button.classList.toggle("hidden", !visible);
            button.setAttribute("aria-pressed", String(visible));
            chart.update();
        });
        button.setAttribute("aria-pressed", "true");
    });
})();
