import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * cancels the invoice `option-uuid` in the backend - a cancellation invoice takes it back (hook `order/invoice/cancel`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const invoice = await hook["order/invoice/cancel"](options.uuid, { created_by: session.getIssuer().uuid });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", locale.translate("Invoice cancelled by {number}.", { number: invoice.reference_number }));
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        const message = getErrorMessage(error);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("Error while cancelling the invoice: {error}", { error: message }));
        throw error;
    }
}
