import type {
    CoreResource,
    Locale,
    ResourceIdentifier,
    ResourceTemplate
} from "@types";

import database from "@src/scripts/database/index.js";
import locale from "@src/scripts/locale/index.js";
import core from "@src/scripts/core/index.js";

/**
 * replaces the property values of a resource dataset, where translations are available
 */
export function resource(
    resourceData: Record<string, any>,
    resource: ResourceIdentifier | ResourceTemplate,
    /** language to which the resource should be localized */
    targetLocale: string
): Record<string, any> {
    try {
        if (!resourceData || !resource) {
            throw "invalid input for localizing";
        }
        const localeDefault = locale.shared.getDefault();
        if (!targetLocale) {
            targetLocale = localeDefault;
        }
        let searchUuid = resourceData.uuid;
        switch (resource) {
            case "article":
                if (resourceData.parent) {
                    searchUuid = resourceData.parent.uuid;
                }
                break;
        }
        // const localeResource = await database.locale.all.getByResource(searchUuid, resource);
        const localeResource = structuredClone(
            core.cache.core.get<Locale>("locale")?.filter(function (item) {
                return (
                    item.resource === resource &&
                    item.resource_uuid === searchUuid
                );
            }) ?? null
        );
        if (!localeResource) {
            throw `no locale data for ${resource} ${resourceData.uuid}`;
        }
        // sort by ascending character length to ensure the replacing is done by correct priority
        localeResource.sort(function (a, b) {
            const aValue = a[localeDefault as keyof Locale];
            const bValue = b[localeDefault as keyof Locale];
            const aLength = typeof aValue === "string" ? aValue.length : 0;
            const bLength = typeof bValue === "string" ? bValue.length : 0;
            return bLength - aLength;
        });
        if (
            typeof localeResource[0] === "object" &&
            targetLocale in localeResource[0] === false
        ) {
            throw `locale ${targetLocale} not found in locale data for ${resource} ${resourceData.uuid}`;
        }
        const propertyRoot = locale.shared.getLocalizeProperties(resource);
        const resourceLocalized = localize(
            propertyRoot,
            resourceData,
            resource,
            targetLocale,
            localeResource
        );
        return resourceLocalized;
    } catch (error) {
        throw error;
    }
}

/**
 * localizes a resource dataset
 */
function localize(
    propertyToLocalize: string[] | null,
    resourceData: Record<string, any>,
    resource: ResourceIdentifier,
    targetLocale: string,
    localeResource: Locale[]
): Record<string, any> {
    const localeDefault = locale.shared.getDefault();
    const localizeField = locale.shared
        .getLocalizeFields(null, resource)
        ?.map(function (item) {
            return item.code;
        });
    const propertyToProcess = [];
    if (propertyToLocalize) {
        for (const item of propertyToLocalize) {
            propertyToProcess.push(item);
        }
    }
    if (localizeField) {
        for (const item of localizeField) {
            propertyToProcess.push(item);
        }
    }
    for (const property of propertyToProcess) {
        if (!resourceData[property] || resourceData[property] === "") {
            continue;
        }
        for (const localeItem of localeResource) {
            resourceData[property] = resourceData[property].replaceAll(
                localeItem[localeDefault as keyof Locale],
                localeItem[targetLocale as keyof Locale] ??
                    localeItem[localeDefault as keyof Locale]
            );
        }
    }
    return resourceData;
}

export async function resourceByProperty(
    resourceData: Record<string, any>,
    resource: ResourceIdentifier,
    property: string,
    targetLocale: string
): Promise<Record<string, any>> {
    switch (resource) {
        case "country":
            resourceData[property] =
                await database.locale.data.getByResourceAndLocale(
                    "country",
                    resourceData.uuid,
                    property,
                    targetLocale,
                    resourceData[property]
                );
            break;
    }
    return resourceData;
}
