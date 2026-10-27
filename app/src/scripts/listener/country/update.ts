import type { Context, CountryUpdate, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const countryData: CountryUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            continent: getValueFromTarget("continent", target, "string"),
            language: getValueFromTarget("language", target, "string"),
            locale: getValueFromTarget("locale", target, "string"),
            iso_code_a2: getValueFromTarget("iso_code_a2", target, "string"),
            iso_code_a3: getValueFromTarget("iso_code_a3", target, "string"),
            currency_uuid: getValueFromTarget("currency", target, "string")
        };
        await hook["country/update"](countryData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Country {name} updated successfully.", { name: countryData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the country: {error}", { error })
        );
        client.execute("toggleLoadingOverlay", false);
    }
}
