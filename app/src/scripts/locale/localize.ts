import type {
    Field,
    Locale,
    ResourceIdentifier,
    ResourceTemplate,
    ResourceUUID
} from "@types";

import database from "@src/scripts/database/index.js";
import locale from "@src/scripts/locale/index.js";
import core from "@src/scripts/core/index.js";

/**
 * the positions of the dictionary entries in the core cache, by resource and uuid of their record - localizing
 * a record looks its entries up here instead of going through the whole dictionary for every single record.
 * rebuilt whenever the cached dictionary is replaced, grows or shrinks; an entry replaced in place keeps
 * its position, and every hit is checked against the record anyway
 */
let localeIndexSource: Locale[] | null = null;
let localeIndexLength = -1;
let localeIndex = new Map<ResourceIdentifier, Map<ResourceUUID, number[]>>();

/**
 * the dictionary entries of one record, in the order the core cache holds them - null without a cached dictionary
 */
function getLocaleOfItem(
    resource: ResourceIdentifier | ResourceTemplate,
    uuid: ResourceUUID
): Locale[] | null {
    const localeAll = core.cache.core.get<Locale>("locale");
    if (!localeAll) {
        return null;
    }
    if (localeAll !== localeIndexSource || localeAll.length !== localeIndexLength) {
        localeIndex = new Map();
        localeAll.forEach(function (item, position) {
            let byUuid = localeIndex.get(item.resource);
            if (!byUuid) {
                byUuid = new Map();
                localeIndex.set(item.resource, byUuid);
            }
            const list = byUuid.get(item.resource_uuid);
            if (list) {
                list.push(position);
            } else {
                byUuid.set(item.resource_uuid, [position]);
            }
        });
        localeIndexSource = localeAll;
        localeIndexLength = localeAll.length;
    }
    return (localeIndex.get(resource)?.get(uuid) ?? [])
        .map(position => localeAll[position])
        .filter((item): item is Locale => Boolean(item) && item!.resource === resource && item!.resource_uuid === uuid);
}

/**
 * replaces the property values of a resource dataset, where translations are available
 */
export function resource(
    resourceData: Record<string, any>,
    resource: ResourceIdentifier | ResourceTemplate,
    /** language to which the resource should be localized */
    targetLocale: string,
    /** how deep linked records are localized already - see `localizeLinked` */
    depth = 0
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
        let localeResource = structuredClone(getLocaleOfItem(resource, searchUuid));
        // a variant with a name of its own is translated by its own translation of it, not by its parent's
        if (resource === "article" && resourceData.parent && resourceData.name !== resourceData.parent.name) {
            const own = (getLocaleOfItem(resource, resourceData.uuid) ?? []).filter(item => item.resource_property === "name");
            localeResource = [
                ...(localeResource ?? []).filter(item => item.resource_property !== "name"),
                ...structuredClone(own)
            ];
        }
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
        localizeLinked(resourceLocalized, resource, targetLocale, depth);
        return resourceLocalized;
    } catch (error) {
        throw error;
    }
}

/** records embedded deeper than this are left as they are */
const linkedDepthMax = 2;

/**
 * localizes the records a record embeds through its `select` and `multi_select` fields
 */
function localizeLinked(
    resourceData: Record<string, any>,
    resourceCode: ResourceIdentifier,
    targetLocale: string,
    depth: number
): void {
    if (depth >= linkedDepthMax) {
        return;
    }
    const fieldLinked = core.cache.core.get<Field>("field")?.filter(function (item) {
        return item.resource === resourceCode
            && Boolean(item.source_resource)
            && (item.type === "select" || item.type === "multi_select");
    }) ?? [];
    const localizable = locale.shared.getLocalizableResources();
    for (const field of fieldLinked) {
        if (!field.source_resource || !localizable.includes(field.source_resource)) {
            continue;
        }
        const value = resourceData[field.code];
        const linked = Array.isArray(value) ? value : [value];
        for (const item of linked) {
            // a link whose record was deleted stays the bare uuid
            if (!item || typeof item !== "object" || !item.uuid) {
                continue;
            }
            try {
                resource(item, field.source_resource, targetLocale, depth + 1);
            } catch (error) { }
        }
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
    // a record is localized field by field: every row is bound to the field its term was found in, so
    // a term can not reach into another field
    for (const property of propertyToProcess) {
        if (!resourceData[property] || resourceData[property] === "") {
            continue;
        }
        if (typeof resourceData[property] !== "string") {
            continue;
        }
        for (const localeItem of localeResource) {
            if (localeItem.resource_property && localeItem.resource_property !== property) {
                continue;
            }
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
