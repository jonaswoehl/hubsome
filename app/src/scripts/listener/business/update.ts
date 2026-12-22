import type { BusinessUpdate, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { validateSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const businessData: BusinessUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            alias: getValueFromTarget("alias", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            page_uuid: getValueFromTarget("page_uuid", target, "string"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            street: getValueFromTarget("street", target, "string"),
            street_number: getValueFromTarget("street_number", target, "string"),
            postal_code: getValueFromTarget("postal_code", target, "string"),
            city: getValueFromTarget("city", target, "string"),
            country_uuid: getValueFromTarget("country", target, "string"),
            reference_number: getValueFromTarget("reference_number", target, "string"),
            website: getValueFromTarget("website", target, "string"),
            tax_number: getValueFromTarget("tax_number", target, "string"),
            vat_id: getValueFromTarget("vat_id", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            phone: getValueFromTarget("phone", target, "string"),
            bank_holder: getValueFromTarget("bank_holder", target, "string"),
            bank_iban: getValueFromTarget("bank_iban", target, "string"),
            bank_bic: getValueFromTarget("bank_bic", target, "string"),
            active: getValueFromTarget("active", target, "boolean"),
            tag: (() => {
                let internal: string[] | null = null;
                let external: string[] | null = null;
                try {
                    internal = getValueFromTarget<string | null>("tag_internal", target, "string")?.split(",") ?? null
                } catch(error) {}
                try {
                    external = getValueFromTarget<string | null>("tag_external", target, "string")?.split(",") ?? null
                } catch(error) {}
                if (!internal && !external) {
                    return null
                }
                return [...(internal ?? []), ...(external ?? [])]
            })(),
            updated_by
        };
        const inputMapped = ["country", "tag_internal", "tag_external"];
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in businessData || inputMapped.includes(item.attributes.name)) {
                continue
            }
            if (!businessData.field) {
                businessData.field = []
            }
            businessData.field.push({
                code: item.attributes.name,
                value: item.value
            })
        }
        validateSlug(businessData.slug, "business", { uuid, optional: true });
        await hook["business/update"](businessData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Business {name} updated successfully.", { name: businessData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the business: {error}", { error })
        );
        client.execute("toggleLoadingOverlay", false);
        throw error;
    }
}
