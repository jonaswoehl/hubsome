import type {
    Field,
    ResourceIdentifier,
    Resource,
    Setting,
    CoreResource,
    ResourceTemplate,
    DatabaseResource,
    Country
} from "@types";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

export function getLocalizeFields(
    fieldAll: Field[] | null,
    resource: ResourceIdentifier
): Field[] | null {
    if (!fieldAll) {
        fieldAll = core.cache.core.get<Field>("field");
    }
    if (!fieldAll) {
        return null;
    }
    const fieldLocalize = [];
    for (const field of fieldAll) {
        if (field.localize && field.resource === resource && field.type !== "json") {
            fieldLocalize.push(field);
        }
    }
    return fieldLocalize.length > 0 ? fieldLocalize : null;
}

/**
 * the property of a record that holds the text of a field to translate - the html of the blocks for a field of type
 * editor (see scripts/shared/editor.ts), the value itself for every other
 */
export function getFieldLocalizeProperty(field: Pick<Field, "code" | "type">): string {
    return field.type === "editor" ? `${field.code}_html` : field.code;
}

/**
 * gets all localizable properties of a given resource
 */
export function getLocalizeProperties(resource: string): string[] | null {
    let resourceToUse: CoreResource | ResourceTemplate;
    if (!(resource in database)) {
        const resourceData = core.cache.core
            .get<Resource>("resource")
            ?.find((item) => item.code === resource);
        if (!resourceData) {
            throw `no resource found for identifier ${resource}`;
        }
        resourceToUse = resourceData.template;
    } else {
        resourceToUse = resource as CoreResource;
    }
    if (!(resourceToUse in database)) {
        throw `invalid database resource ${resource}`;
    }
    if (!database[resourceToUse]?.setup?.column) {
        throw `no column definition for resource ${resource}`;
    }
    const property = [];
    for (const [key, value] of Object.entries(
        database[resourceToUse]?.setup?.column ?? {}
    )) {
        switch (key) {
            case "content":
                if (!value.localize) continue
                property.push("html")
                break;
            default:
                if (!value.localize) continue
                // the blocks of the editor are translated in their html - see `editor` of a column definition
                property.push(value.editor ? `${key}_html` : key);
                break;
        }
    }
    if (property.length === 0) {
        return null;
    }
    return property;
}

export function getLocalizableResources(): string[] {
    const resources = [];
    for (const resource in database) {
        if (!database[resource as CoreResource]?.setup?.column) {
            continue;
        }
        if (
            !Object.values(
                database[resource as CoreResource].setup.column
            ).some(function (item) {
                return item.localize;
            }) &&
            !getLocalizeFields(null, resource)
        ) {
            continue;
        }
        resources.push(resource);
    }
    for (const resource of core.cache.core.get<Resource>("resource") ?? []) {
        if (!getLocalizeFields(null, resource.code)) {
            continue;
        }
        resources.push(resource.code);
    }
    return resources;
}

export function getDefault(): string {
    const setting = core.cache.core.get<Setting>("setting");
    if (!(setting.core.language.available[0] as unknown as Country)?.locale) {
        throw "can not determine default locale";
    }
    return (setting.core.language.available[0] as unknown as Country).locale;
}
