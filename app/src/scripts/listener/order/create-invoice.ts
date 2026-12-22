import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

/**
 * makes the invoice of an order in the backend (hook `order/invoice/create`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const invoice = await hook["order/invoice/create"](options.uuid, { created_by: session.getIssuer().uuid });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", locale.translate("Invoice {number} created.", { number: invoice.reference_number }));
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        const { reason, message } = (typeof error === "object" && error !== null ? error : {}) as { reason?: string; message?: string };
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            reason === "invoice_seller_missing"
                ? locale.translate("The invoice needs the name, the address and the tax number or VAT ID of the business that writes the invoices. Choose it in the shop settings under Invoices and complete it there.")
                : locale.translate("Error while creating the invoice: {error}", { error: message ?? String(error) })
        );
        throw error;
    }
}
