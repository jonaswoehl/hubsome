import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * downloads the document of the invoice `option-uuid` in the backend (hook `order/invoice/get-pdf`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { pdf, name } = await hook["order/invoice/get-pdf"](options.uuid);
        client.execute("toggleLoadingOverlay", false);
        client.download(pdf, name);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        const message = getErrorMessage(error);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("Error while creating the invoice document: {error}", { error: message }));
        throw error;
    }
}
