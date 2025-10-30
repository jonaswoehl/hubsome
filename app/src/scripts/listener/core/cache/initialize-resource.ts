import type { Context, ListenerTarget, ResourceIdentifier } from "@src/types/index.js";
import { initializeResource } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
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
