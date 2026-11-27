import type { Context, ResourceUUID, Unit, UnitUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a unit, e.g. from the resource list: the copy gets the name with the addition "(Copy)" - along with the
 * kind of unit and the symbol. articles keep the original
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const unit = core.cache.core.getResourceByKey<Unit>("unit", "uuid", options.uuid);
        if (!unit) {
            throw `unit with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const name = locale.translate("{title} (Copy)", { title: unit.name });
        const unitCreated = await hook["unit/create"]({ name, type: unit.type, symbol: unit.symbol, created_by: issuer });
        if (!unitCreated) {
            throw "the copy was not created";
        }
        const unitData: UnitUpdate = {
            uuid: unitCreated.uuid,
            name,
            type: unit.type,
            symbol: unit.symbol,
            updated_by: issuer
        };
        await hook["unit/update"](unitData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Unit {name} duplicated as {copy}.", { name: unit.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the unit: {error}", { error })
        );
        throw error;
    }
}
