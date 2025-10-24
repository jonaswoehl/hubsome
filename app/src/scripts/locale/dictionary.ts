import type {
    Article,
    Field,
    Locale,
    ResourceIdentifier,
    ResourceUUID,
    Site,
    Template
} from "@types";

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
                default:
                    // console.log(`invalid resource ${resource}; valid resources are article, page, post and template`)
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
        if (resourceData[field.code] && resourceData[field.code] !== "") {
            for (const term of extractTermsFromString(
                resourceData[field.code]
            )) {
                const exists = localeExistingMap
                    ? [...localeExistingMap.values()].find(function (item) {
                          return item[localeDefault as keyof Locale] === term;
                      })
                    : false;
                if (exists) {
                    localeExistingMap.delete(exists);
                    continue;
                }
                await database.locale.data.create({
                    resource,
                    resource_uuid: resourceData.uuid,
                    resource_property: field.code,
                    locale: localeDefault,
                    term
                });
            }
        }
    }
}

function extractTermsFromString(string: string): string[] {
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
        if (item[property] !== null && item[property] !== "") {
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
                        ? [...localeExistingMap.values()].find(function (item) {
                              return (
                                  item[localeDefault as keyof Locale] === term
                              );
                          })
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
    }
    if (!fieldAll || !localeExistingMap) {
        return;
    }
    await localizeFields(fieldAll, resource, item, localeExistingMap);
    await cleanUp(localeExistingMap);
}

export async function indexArticle(articleData: Article): Promise<void> {
    if (articleData.parent) {
        return;
    }
    const fieldAll = core.cache.core.get<Field>("field");
    const propertyToLocalize = ["description"];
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
                              return item[localeDefault] === term;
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
