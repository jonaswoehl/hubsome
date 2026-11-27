import type { Context, ResourceUUID, TaxRate, TaxRateUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the column `name`, see database/tax_rate/setup.ts */
const nameLength = 50;

/**
 * duplicates a tax rate, e.g. from the resource list: the copy gets the name with the addition "(Copy)" - the name is
 * unique, so a further copy gets a number ("(Copy) 2", …) - and the same rate. articles keep the original
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const taxRate = core.cache.core.getResourceByKey<TaxRate>("tax_rate", "uuid", options.uuid);
        if (!taxRate) {
            throw `tax rate with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const taken = new Set((core.cache.core.get<TaxRate>("tax_rate") ?? []).map(({ name }) => name.toLowerCase()));
        const nameCopy = locale.translate("{title} (Copy)", { title: taxRate.name });
        let name: string | null = null;
        for (let index = 1; index < 1000; index++) {
            const suffix = index === 1 ? "" : ` ${index}`;
            const candidate = `${nameCopy.slice(0, nameLength - suffix.length)}${suffix}`;
            if (!taken.has(candidate.toLowerCase())) {
                name = candidate;
                break;
            }
        }
        if (!name) {
            throw `no free name for a copy of ${taxRate.name}`;
        }
        const taxRateCreated = await hook["tax_rate/create"]({ name, rate: taxRate.rate, created_by: issuer });
        if (!taxRateCreated) {
            throw "the copy was not created";
        }
        const taxRateData: TaxRateUpdate = {
            uuid: taxRateCreated.uuid,
            name,
            rate: taxRate.rate,
            updated_by: issuer
        };
        await hook["tax_rate/update"](taxRateData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tax rate {name} duplicated as {copy}.", { name: taxRate.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the tax rate: {error}", { error })
        );
        throw error;
    }
}
