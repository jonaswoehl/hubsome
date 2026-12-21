import type {
    ResourceUUID,
    Setting,
    SettingCoreOrder
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import {
    getReferencePeriod,
    getReferenceVariables,
    normalizeReference
} from "@src/scripts/database/setting/core/order.js";

/**
 * the settings of the orders: the order numbers (`reference` - `pattern`, a template with `{{number}}` and the date of
 * the order - `year`, `year_short`, `month`, `day`, `quarter`, `week`, `week_year` -, e.g. `SHOP-{{year}}-{{number}}`;
 * the next number, the digits it is padded to and `reset`, whether it starts at 1 again with every `year` or `month`)
 * and the mails (`mail.customer` - the buyer gets the mails of an order, `mail.notify` - an address that gets a copy
 * of every new order, or null). a next number an order already has is skipped when it is taken
 */
export default async function (
    order: SettingCoreOrder,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreOrder> {
    const reference = order?.reference;
    const mail = order?.mail;
    if (!reference || typeof reference !== "object" || !mail || typeof mail !== "object") {
        throw new StatusError(422, "invalid_body", "the order settings need reference and mail");
    }
    // the pattern rendered once with today - a template that does not work is refused here, not at the next order
    const variables = getReferenceVariables();
    const { reference: normalized } = await normalizeReference(reference, variables);
    if (typeof mail.customer !== "boolean") {
        throw new StatusError(422, "invalid_body", "mail.customer is true or false");
    }
    const notify = typeof mail.notify === "string" && mail.notify.trim() ? mail.notify.trim() : null;
    if (notify !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notify)) {
        throw new StatusError(422, "order_notify_invalid", "mail.notify is an email address or null");
    }
    if (mail.notify !== undefined && mail.notify !== null && typeof mail.notify !== "string") {
        throw new StatusError(422, "order_notify_invalid", "mail.notify is an email address or null");
    }
    await database.setting.core.order.update({
        // the number given holds for the period it is saved in - the next one starts at 1 again
        reference: { ...normalized, period: getReferencePeriod(normalized.reset, variables) },
        mail: { customer: mail.customer, notify }
    }, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.order;
}
