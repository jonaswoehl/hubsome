import type { Context, Resource, ResourceFieldUpdate, ResourceIdentifier, ResourceUUID, SharedTemplate, SharedTemplateUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    /** the code of the custom resource (on the blank template) the item belongs to */
    resource_alias: ResourceIdentifier;
};

/**
 * duplicates an item of a custom resource on the blank (shared) template, e.g. from the resource list: the copy gets
 * the slug with the addition "-copy" and - if the field that names the items (`identifier`) is a text field - the
 * title with the addition "(Copy)", along with the page, the sitemap setting and the values of the fields (except
 * unique ones). the copy is inactive, so it does not go live unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { resource_alias: resourceAlias } = options;
    client.execute("toggleLoadingOverlay", true);
    try {
        const definition = core.cache.core.getResourceByKey<Resource>("resource", "code", resourceAlias);
        if (definition.template !== "shared") {
            throw `${resourceAlias} is no resource on the blank template`;
        }
        const item = core.cache.core.getResourceByKey<SharedTemplate>(resourceAlias, "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const slug = item.slug ? shared.slug.getCopy(item.slug) : null;
        const field: ResourceFieldUpdate[] = [];
        let title: string | null = null;
        // `item.field` holds the definitions of the fields, their values lie on the item under their codes - a relation
        // to one item is held resolved, so it is written back as its uuid (a relation to many is taken as it is)
        for (const { code, unique, type } of item.field ?? []) {
            if (!(code in item)) {
                continue;
            }
            const value = type === "select" && item[code] && typeof item[code] === "object"
                ? item[code].uuid ?? null
                : item[code];
            // the field naming the items is told apart from the original - unique or not, as "(Copy)" makes it so
            if (code === definition.identifier && type === "text" && typeof value === "string" && value) {
                title = getTitleCopy(
                    (titleCopy) => locale.translate("{title} (Copy)", { title: titleCopy }),
                    value,
                    unique ? (titleCopy) => core.cache.core.findResourceByKey(resourceAlias, code, titleCopy) !== null : () => false
                );
                field.push({ code, value: title });
                continue;
            }
            // the copy starts empty - an empty value is left out, so a field made required later does not refuse it
            if (unique || value === null || value === undefined) {
                continue;
            }
            field.push({ code, value });
        }
        const itemCreated = await hook["shared/create"]({ created_by: issuer }, resourceAlias);
        const itemData: SharedTemplateUpdate = {
            uuid: itemCreated.uuid,
            slug,
            page_uuid: item.page_uuid,
            sitemap_exclude: item.sitemap_exclude,
            published: false,
            updated_by: issuer,
            field: field.length > 0 ? field : null
        };
        await hook["shared/update"](itemData, resourceAlias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            title
                ? locale.translate("Item {name} duplicated as {copy}.", { name: item[definition.identifier ?? ""] ?? "", copy: title })
                : locale.translate("Item duplicated successfully.")
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the item: {error}", { error })
        );
        throw error;
    }
}

/**
 * the first free title of a copy: "{title} (Copy)", then "{title} (Copy) 2", …
 */
function getTitleCopy(translate: (title: string) => string, title: string, isTaken: (title: string) => boolean): string {
    for (let index = 1; index < 1000; index++) {
        const titleCopy = translate(title) + (index === 1 ? "" : ` ${index}`);
        if (!isTaken(titleCopy)) {
            return titleCopy;
        }
    }
    throw `no free title for a copy of ${title}`;
}
