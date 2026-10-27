import type { Context, CountryInsert, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const countryData: CountryInsert = {
            continent: getValueFromTarget("continent", target, "string"),
            iso_code_a2: getValueFromTarget("iso_code_a2", target, "string"),
            iso_code_a3: getValueFromTarget("iso_code_a3", target, "string"),
            language: getValueFromTarget("language", target, "string"),
            locale: getValueFromTarget("locale", target, "string"),
            name: getValueFromTarget("name", target, "string")
        };
        await hook["country/create"](countryData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Country {name} created successfully.", { name: countryData.name })
        );
        client.execute("toggleOverlay", "#overlay-country-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the country: {error}", { error })
        );
    }
}
