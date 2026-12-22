import type {
    ResourceIdentifier,
    ResourceUUID,
    SharedTemplate,
    TableColumnDefinition,
    ResourceExportOptions
} from "@types";

import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";

import {
    htmlToMarkdown,
    markdownToHtml,
    htmlToPlain
} from "../../../shared/convert.js";

export default async function (
    uuidArray: ResourceUUID[],
    resource: ResourceIdentifier,
    properties: TableColumnDefinition[],
    options: ResourceExportOptions
): Promise<Buffer> {
    if (!uuidArray) {
        throw "missing resource data";
    }
    if (!Array.isArray(uuidArray)) {
        throw "resource uuid input must be of type array";
    }
    const validFormats = ["xlsx", "csv", "json"];
    if (!validFormats.includes(options.format)) {
        throw `invalid format ${options.format}; valid export formats are ${validFormats.join(", ")}`;
    }
    // an empty selection exports all items of the resource
    if (uuidArray.length === 0) {
        const resourceAll = (core.cache.core.get(resource) ?? []) as SharedTemplate[];
        uuidArray = resourceAll.map(function (item) {
            return item.uuid;
        });
    }
    const resourceData: Record<string,any>[] = [];
    switch (options.data_format) {
        case "raw":
            for (const uuid of uuidArray) {
                resourceData.push(
                    core.cache.core.getResourceByKey(resource, "uuid", uuid)
                );
            }
            const firstItem = resourceData.at(0);
            if (!firstItem) {
                throw ""
            }
            properties = properties.filter(function (item) {
                return item.id in firstItem
            });
            break;
        case "default":
        default:
            const resourceAll = core.cache.core.get(
                resource
            ) as SharedTemplate[];
            if (!resourceAll) {
                throw "";
            }
            for (const item of resourceAll) {
                if (!uuidArray.includes(item.uuid)) {
                    continue;
                }
                resourceData.push(item);
            }
            break;
    }
    switch (options.text_format) {
        case "markdown":
        case "html":
        case "plain":
            for (const item of resourceData) {
                if (typeof item !== "object") {
                    continue;
                }
                for (const [key, value] of Object.entries(item)) {
                    if (typeof value !== "string") {
                        continue;
                    }
                    switch (options.text_format) {
                        case "markdown":
                            try {
                                item[key] = htmlToMarkdown(value);
                            } catch (error) {
                                console.log(error);
                            }
                            break;
                        case "html":
                            try {
                                item[key] = markdownToHtml(value);
                            } catch (error) { }
                            break;
                        case "plain":
                            try {
                                item[key] = htmlToPlain(value);
                            } catch (error) { }
                            break;
                    }
                }
            }
            break;
    }
    let buffer = null;
    switch (options.format) {
        case "xlsx":
        case "csv":
            buffer = await file.table.create(properties, resourceData, {
                format: options.format
            });
            break;
        case "json":
            const result = structuredClone(resourceData).map(function (item) {
                for (const key in item) {
                    if (
                        properties.some(function (item) {
                            return item.id === key;
                        })
                    ) {
                        continue;
                    }
                    delete item[key];
                }
                return item;
            });
            buffer = Buffer.from(JSON.stringify(result), "utf-8");
            break;
    }
    return buffer;
}
