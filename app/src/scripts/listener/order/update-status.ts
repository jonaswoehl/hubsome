import type { Context, ListenerTarget, OrderStatus, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * changes the status of an order in the backend (hook `order/update-status`) - from the select `status`. the buyer
 * gets the mail `order_updated`, `cancelled` gives the stock back
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    const status = target.find(item => item.attributes.name === "status")?.value as OrderStatus | undefined;
    if (!status) {
        return;
    }
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const order = await hook["order/update-status"](options.uuid, status, { updated_by });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The status of order {number} was changed.", { number: order.reference_number })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while changing the status: {error}", { error })
        );
        throw error;
    }
}
