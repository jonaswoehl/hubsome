import type {
    Article,
    Field,
    Global,
    Locale,
    Resource,
    ResourceIdentifier,
    ResourceUUID,
    Site,
    Template
} from "@types";
import type { WrittenItemMap } from "@src/scripts/core/cache/core.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";

export async function index(
    /** only index the locales of the given resource */
    resourceToIndex?: ResourceIdentifier
): Promise<void> {
    await database.locale.data.updateLanguageAvailable();
    const resources = locale.shared.getLocalizableResources();
    for (const resource of resources) {
        if (resourceToIndex && resource !== resourceToIndex) {
            continue;
        }
        const resourceAll = core.cache.core.get<any>(resource);
        if (!resourceAll) {
            continue;
        }
        for (const item of resourceAll) {
            switch (resource) {
                case "article":
                    await indexArticle(item);
                    break;
                case "page":
                case "post":
                case "template":
                    await indexSite(resource, item);
                    break;
                case "global":
                    await indexGlobal(item);
                    break;
                default:
                    // a custom resource - indexed by its fields flagged `localize`
                    if (isCustomResource(resource)) {
                        await indexResource(resource, item);
                    }
                    continue;
            }
        }
    }
    await core.cache.core.initializeResource("locale");
}

async function localizeFields(
    fieldAll: Field[],
    resource: ResourceIdentifier,
    resourceData: Record<string, any>,
    localeExistingMap: Set<Locale>
): Promise<void> {
    const localizeFields = locale.shared.getLocalizeFields(fieldAll, resource);
    if (!localizeFields) {
        return;
    }
    const localeDefault = locale.shared.getDefault();
    for (const field of localizeFields) {
        const property = locale.shared.getFieldLocalizeProperty(field);
        if (typeof resourceData[property] === "string" && resourceData[property] !== "") {
            for (const term of extractTermsFromString(
                resourceData[property]
            )) {
                // matched by term and field - the same term in two fields has a row for each, as
                // records are localized field by field
                const exists = localeExistingMap
                    ? [...localeExistingMap.values()].find(function (item) {
                          return item.resource_property === property
                              && item[localeDefault as keyof Locale] === term;
                      })
                    : false;
                if (exists) {
                    localeExistingMap.delete(exists);
                    continue;
                }
                await database.locale.data.create({
                    resource,
                    resource_uuid: resourceData.uuid,
                    resource_property: property,
                    locale: localeDefault,
                    term
                });
            }
        }
    }
}

/**
 * wether a resource is a custom resource rather than a core one
 */
export function isCustomResource(resource: ResourceIdentifier): boolean {
    return core.cache.core.get<Resource>("resource")?.some(item => item.code === resource) ?? false;
}

/**
 * indexes the fields flagged `localize` of one record of a custom resource: every term becomes a
 * `locale` row in the column of the default locale, bound to the record and to the field it was
 * found in, and rows whose term is gone are removed.
 */
export async function indexResource(
    resource: ResourceIdentifier,
    item: Record<string, any>
): Promise<void> {
    const fields = locale.shared.getLocalizeFields(null, resource);
    if (!fields || !item?.uuid) {
        return;
    }
    const localeExistingMap = (await getLocaleExistingMap(resource, item.uuid)) ?? new Set<Locale>();
    const localeDefault = locale.shared.getDefault();
    for (const field of fields) {
        const property = locale.shared.getFieldLocalizeProperty(field);
        const value = item[property];
        if (typeof value !== "string" || value === "") {
            continue;
        }
        for (const term of extractTermsFromString(value)) {
            const exists = [...localeExistingMap.values()].find(function (localeItem) {
                return localeItem.resource_property === property
                    && localeItem[localeDefault as keyof Locale] === term;
            });
            if (exists) {
                localeExistingMap.delete(exists);
                continue;
            }
            await database.locale.data.create({
                resource,
                resource_uuid: item.uuid,
                resource_property: property,
                locale: localeDefault,
                term
            });
        }
    }
    await cleanUp(localeExistingMap);
}

/**
 * a global is translated only when it says so (`localize`) - and never when it is encrypted, whose value would
 * otherwise be written to the dictionary as plain text. without either, its entries are removed
 */
export async function indexGlobal(item: Global): Promise<void> {
    const localeExistingMap = (await getLocaleExistingMap("global", item.uuid)) ?? new Set<Locale>();
    if (item.localize && !item.encrypt && typeof item.value === "string" && item.value !== "") {
        const localeDefault = locale.shared.getDefault();
        for (const term of extractTermsFromString(item.value)) {
            const exists = [...localeExistingMap.values()].find(function (localeItem) {
                return localeItem.resource_property === "value"
                    && localeItem[localeDefault as keyof Locale] === term;
            });
            if (exists) {
                localeExistingMap.delete(exists);
                continue;
            }
            await database.locale.data.create({
                resource: "global",
                resource_uuid: item.uuid,
                resource_property: "value",
                locale: localeDefault,
                term
            });
        }
    }
    await cleanUp(localeExistingMap);
}

/**
 * keeps the dictionary and the localized cache of a global in step with it - also once it is deleted
 */
export async function syncGlobal(uuid: ResourceUUID): Promise<void> {
    const item = core.cache.core.get<Global>("global")?.find(entry => entry.uuid === uuid);
    if (item) {
        await indexGlobal(item);
    } else {
        const localeExistingMap = await getLocaleExistingMap("global", uuid);
        if (localeExistingMap) {
            await cleanUp(localeExistingMap);
        }
    }
    await core.cache.core.initializeResource("locale");
    await core.cache.core.cacheResourceLocale("global");
}

/**
 * rebuilds the localized cache of a resource and of every resource linking to it
 */
async function cacheResourceLocaleWithDependents(resource: ResourceIdentifier): Promise<void> {
    const dependents = new Set<ResourceIdentifier>([resource]);
    for (const field of core.cache.core.get<Field>("field") ?? []) {
        if (field.source_resource === resource && field.resource) {
            dependents.add(field.resource);
        }
    }
    for (const item of dependents) {
        await core.cache.core.cacheResourceLocale(item);
    }
}

/**
 * keeps the dictionary and the localized cache of a custom resource in step with one of its records.
 * `written` limits the localized cache to these items, otherwise the whole resource and its dependents are localized anew
 */
export async function syncResourceItem(
    resource: ResourceIdentifier,
    uuid: ResourceUUID,
    written?: WrittenItemMap
): Promise<void> {
    // a resource without fields of its own to translate still has a localized cache - it is built along with
    // the resources it links to, so it has to follow every write all the same
    if (locale.shared.getLocalizeFields(null, resource)) {
        const item = core.cache.core.get<Record<string, any>>(resource)?.find(entry => entry.uuid === uuid);
        if (item) {
            await indexResource(resource, item);
        }
        await core.cache.core.initializeResource("locale");
    }
    await cacheLocale(resource, written);
}

/**
 * removes every `locale` row of a deleted record, together with its translations, and drops the
 * record from the localized cache of its resource
 */
export async function removeResourceItem(
    resource: ResourceIdentifier,
    uuid: ResourceUUID,
    written?: WrittenItemMap
): Promise<void> {
    // see `syncResourceItem` - the localized cache follows the delete even without fields to translate
    if (locale.shared.getLocalizeFields(null, resource)) {
        const localeExistingMap = await getLocaleExistingMap(resource, uuid);
        if (localeExistingMap) {
            await cleanUp(localeExistingMap);
            await core.cache.core.initializeResource("locale");
        }
    }
    await cacheLocale(resource, written);
}

/**
 * localizes the items a write touched anew - or, without them, the whole resource and its dependents
 */
async function cacheLocale(resource: ResourceIdentifier, written?: WrittenItemMap): Promise<void> {
    if (written) {
        await core.cache.core.cacheResourceItemLocale(written);
        return;
    }
    await cacheResourceLocaleWithDependents(resource);
}

function extractTermsFromString(string: string): string[] {
    // code is no text to translate - e.g. the script a diagram of an editor column provides
    string = string.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
    if (string.trim() === "") {
        return [];
    }
    const regexHtml = /<.*?>|{{.*?}}/gm;
    if (!regexHtml.test(string)) {
        return [string];
    }
    const elements = string.split(regexHtml);
    const filtered = elements.filter(function (item) {
        const regex = /[A-Z|a-z]/gm;
        return regex.test(item);
    });
    if (filtered.length === 0) {
        return [];
    }
    return filtered.map(function (item) {
        return item.replaceAll(/^[\n|\t|\s]*/gm, "");
    });
}

export async function indexSite(
    resource: "page" | "post" | "template",
    item: Site | Template
): Promise<void> {
    // html
    const fieldAll = core.cache.core.get<Field>("field");
    const localeExistingMap = await getLocaleExistingMap(resource, item.uuid);
    const localeDefault = locale.shared.getDefault();
    const propertytoLocalize = locale.shared.getLocalizeProperties(resource);
    for (const property of propertytoLocalize ?? []) {
        if (!item[property]) {
            continue
        }
        const terms = extractTermsFromString(item[property]);
        for (const term of terms) {
            const existingLocale =
                await database.locale.data.getByResourceAndLocale(
                    resource,
                    item.uuid,
                    property,
                    localeDefault,
                    term
                );
            if (existingLocale) {
                const exists = localeExistingMap
                    ? [...localeExistingMap.values()].find((item) => item.resource_property === property && item[localeDefault as keyof Locale] === term)
                    : false;
                if (exists && localeExistingMap) {
                    localeExistingMap.delete(exists);
                    continue;
                }
            }
            await database.locale.data.create({
                resource,
                resource_uuid: item.uuid,
                resource_property: property,
                locale: localeDefault,
                term
            });
        }
    }
    if (!fieldAll || !localeExistingMap) {
        return;
    }
    await localizeFields(fieldAll, resource, item, localeExistingMap);
    await cleanUp(localeExistingMap);
}

export async function indexArticle(articleData: Article): Promise<void> {
    // a variant takes its description and fields from its parent - its name it may have of its own
    if (articleData.parent) {
        await indexVariantName(articleData);
        return;
    }
    const fieldAll = core.cache.core.get<Field>("field");
    // the html of the blocks of the description - see scripts/shared/editor.ts
    const propertyToLocalize = ["description_html", "name"];
    const localeExistingMap = await getLocaleExistingMap(
        "article",
        articleData.uuid
    );
    const localeDefault = locale.shared.getDefault();
    for (const property of propertyToLocalize) {
        if (articleData[property] && articleData[property] !== "") {
            const terms = extractTermsFromString(articleData[property]);
            for (const term of terms) {
                const existingLocale =
                    await database.locale.data.getByResourceAndLocale(
                        "article",
                        articleData.uuid,
                        property,
                        localeDefault,
                        term
                    );
                if (existingLocale) {
                    const exists = localeExistingMap
                        ? [...localeExistingMap.values()].find(function (item) {
                              return item.resource_property === property && item[localeDefault] === term;
                          })
                        : false;
                    if (exists && localeExistingMap) {
                        localeExistingMap.delete(exists);
                        continue;
                    }
                }
                await database.locale.data.create({
                    resource: "article",
                    resource_uuid: articleData.uuid,
                    resource_property: property,
                    locale: localeDefault,
                    term
                });
            }
        }
    }
    if (!fieldAll || !localeExistingMap) {
        return;
    }
    await localizeFields(fieldAll, "article", articleData, localeExistingMap);
    await cleanUp(localeExistingMap);
}

/**
 * the name of a variant, translated by itself (e.g. "Shirt red") - not by the translations of its parent, whose name
 * ("Shirt") would be replaced inside it. a variant with the name of its parent takes the parent's translation, so its
 * own is removed
 */
async function indexVariantName(articleData: Article): Promise<void> {
    const localeExistingMap = (await getLocaleExistingMap("article", articleData.uuid)) ?? new Set<Locale>();
    const localeDefault = locale.shared.getDefault();
    const term = typeof articleData.name === "string" ? articleData.name.trim() : "";
    if (term !== "" && term !== articleData.parent?.name) {
        const exists = [...localeExistingMap.values()].find(function (item) {
            return item.resource_property === "name" && item[localeDefault as keyof Locale] === term;
        });
        if (exists) {
            localeExistingMap.delete(exists);
        } else {
            await database.locale.data.create({
                resource: "article",
                resource_uuid: articleData.uuid,
                resource_property: "name",
                locale: localeDefault,
                term
            });
        }
    }
    await cleanUp(localeExistingMap);
}

async function getLocaleExistingMap(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Set<Locale> | null> {
    const localeExisting = await database.locale.all.getByResource(
        resourceUuid,
        resource
    );
    if (!localeExisting) {
        return null;
    }
    const localeExistingMap: Set<Locale> = new Set();
    for (const item of localeExisting) {
        localeExistingMap.add(database.locale.shared.extend(item));
    }
    return localeExistingMap;
}

async function cleanUp(localeExistingMap: Set<Locale>): Promise<void> {
    if (!localeExistingMap || localeExistingMap.size === 0) {
        return;
    }
    for (const localeData of localeExistingMap.values()) {
        await database.locale.data.remove(localeData);
    }
}
