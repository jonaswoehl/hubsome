import type { Context, ListenerTarget, ResourceUUID, Voucher } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getTargetValue, readTargetText } from "../shared.js";
import { readDate, readVoucherForm } from "./shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const current = core.cache.core.getResourceByKey<Voucher>("voucher", "uuid", options.uuid);
        if (!current) {
            throw `voucher ${options.uuid} not found`;
        }
        const form = readVoucherForm(target);
        const voucher = await hook["voucher/update"]({
            uuid: current.uuid,
            code: readTargetText(target, "code") ?? current.code,
            ...form,
            description: readTargetText(target, "description"),
            active: getTargetValue(target, "active") === true,
            start_at: readDate(target, "start_at", utility.session.id),
            end_at: readDate(target, "end_at", utility.session.id),
            updated_by
        });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Voucher {code} updated successfully.", { code: voucher.code })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the voucher: {error}", { error })
        );
        throw error;
    }
}
