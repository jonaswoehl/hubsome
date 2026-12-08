import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** cancels an order in the backend - the stock it took is given back (hook `order/cancel`) */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const order = await hook["order/cancel"](options.uuid, { updated_by });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Order {number} cancelled.", { number: order.reference_number })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while cancelling the order: {error}", { error })
        );
        throw error;
    }
}
