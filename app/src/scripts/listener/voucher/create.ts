import type { Context, ListenerTarget } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

import { readText, readVoucherForm } from "./shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    const code = readText(target, "code");
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        if (!code) {
            throw locale.translate("A voucher needs a code.");
        }
        const form = readVoucherForm(target);
        const voucher = await hook["voucher/create"]({
            code,
            ...form,
            active: true,
            created_by
        });
        await completeCreate(client, "voucher");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Voucher {code} created successfully.", { code: voucher.code })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the voucher: {error}.", { error })
        );
        throw error;
    }
}
