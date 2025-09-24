import { initializeResource } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        await initializeResource(options.resource);
        await rebuild();
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Cache Resource ${options.resource} erfolgreich initialisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Initialisieren der Cache Resource: ${error}`
        );
        client.execute("toggleLoadingOverlay", false);
    }
}
