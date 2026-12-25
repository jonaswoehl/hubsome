import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * cancels the invoice `option-uuid` in the backend - a cancellation invoice takes it back (hook `order/invoice/cancel`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { session, hook, locale } = utility;
    await runWithStatus(utility, async function () {
        const invoice = await hook["order/invoice/cancel"](options.uuid, { created_by: session.getIssuer().uuid });
        return locale.translate("Invoice cancelled by {number}.", { number: invoice.reference_number });
    }, "Error while cancelling the invoice: {error}");
}
