import * as core from "../core/index.js";
import * as database from "../database/index.js";

/**
 *
 * @param {import("@hubsome/types").Field[] | null} fieldAll
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {import("@hubsome/types").Field[] | null}
 */
function getLocalizeFields(fieldAll, resource) {
    if (!fieldAll) {
        fieldAll = core.cache.core.get("field");
    }
    if (!fieldAll) {
        return null;
    }
    const fieldLocalize = [];
    for (const field of fieldAll) {
        if (field.localize && field.resource === resource) {
            fieldLocalize.push(field);
        }
    }
    return fieldLocalize.length > 0 ? fieldLocalize : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {string[] | null}
 */
function getLocalizeProperties(resource) {
    if (!database[resource]) {
        const resourceData = core.cache.core
            .get("resource")
            ?.find(function (item) {
                return item.code === resource;
            });
        if (resourceData) {
            resource = resourceData.template;
        }
    }
    if (!database[resource]) {
        throw `invalid database resource ${resource}`;
    }
    if (!database[resource].setup?.column) {
        throw `no column definition for resource ${resource}`;
    }
    const property = [];
    for (const [key, value] of Object.entries(
        database[resource].setup.column
    )) {
        if (!value.localize) {
            continue;
        }
        property.push(key);
    }
    if (property.length === 0) {
        return null;
    }
    return property;
}

/**
 *
 * @returns {string[]}
 */
function getLocalizableResources() {
    const resources = [];
    for (const resource in database) {
        if (!database[resource].setup?.column) {
            continue;
        }
        if (
            !Object.values(database[resource].setup.column).some(
                function (item) {
                    return item.localize;
                }
            ) &&
            !getLocalizeFields(null, resource)
        ) {
            continue;
        }
        resources.push(resource);
    }
    for (const resource of core.cache.core.get("resource") ?? []) {
        if (!getLocalizeFields(null, resource.code)) {
            continue;
        }
        resources.push(resource.code);
    }
    return resources;
}

/**
 *
 * @returns {string}
 */
function getDefault() {
    const setting = core.cache.core.get("setting");
    return setting.core.language.available.at(0).locale;
}

export {
    getDefault,
    getLocalizeFields,
    getLocalizeProperties,
    getLocalizableResources
};
