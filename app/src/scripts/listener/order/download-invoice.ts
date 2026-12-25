import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * downloads the document of the invoice `option-uuid` in the backend (hook `order/invoice/get-pdf`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { client, hook } = utility;
    await runWithStatus(utility, async function () {
        const { pdf, name } = await hook["order/invoice/get-pdf"](options.uuid);
        client.download(pdf, name);
        return null;
    }, "Error while creating the invoice document: {error}", { refresh: false });
}
