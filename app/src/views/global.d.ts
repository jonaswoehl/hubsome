import type { Chart } from "chart.js";

/**
 * what the scripts beside the views find in the page besides the runtime (`static/runtime/global.d.ts`) and the main
 * script of the backend. a script is written into the page, so it only imports types
 */
declare global {
    interface Window {
        /** loaded from a cdn by the views with a chart, in the version of the dev dependency - missing if that failed */
        Chart?: typeof Chart;
    }
}

declare module "chart.js" {
    interface LineControllerDatasetOptions {
        /** tells the lines apart, the buttons of the legend name it */
        id?: string;
    }
}
