import type { Business, BusinessUpdate, Context, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a business: unique field values are not copied, and the reference number stays empty, it identifies the
 * original in other systems. the copy is inactive, so it does not go live unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const business = core.cache.core.getResourceByKey<Business>("business", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const name = locale.translate("{title} (Copy)", { title: business.name });
        const businessCreated = await hook["business/create"]({ name, created_by: issuer });
        if (!businessCreated) {
            throw "the copy was not created";
        }
        const businessData: BusinessUpdate = {
            uuid: businessCreated.uuid,
            name,
            alias: business.alias,
            // a business without a slug keeps none, the column is nullable
            ...(business.slug ? { slug: shared.slug.getCopy(business.slug) } : {}),
            page_uuid: business.page_uuid,
            sitemap_exclude: business.sitemap_exclude,
            street: business.street,
            street_number: business.street_number,
            postal_code: business.postal_code,
            city: business.city,
            country_uuid: business.country_uuid,
            website: business.website,
            tax_number: business.tax_number,
            vat_id: business.vat_id,
            email: business.email,
            phone: business.phone,
            bank_holder: business.bank_holder,
            bank_iban: business.bank_iban,
            bank_bic: business.bank_bic,
            active: false,
            updated_by: issuer,
            tag: business.tag?.map(({ uuid }) => uuid) ?? null,
            field: shared.field.getCopyValues(business)
        };
        await hook["business/update"](businessData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Business {name} duplicated as {copy}.", { name: business.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the business: {error}", { error })
        );
        throw error;
    }
}
