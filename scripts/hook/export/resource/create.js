import { create } from "../../../file/table.js";
import {
    htmlToMarkdown,
    markdownToHtml,
    htmlToPlain
} from "../../../shared/convert.js";
import { get } from "../../../core/cache/core.js";
import { getResourceByKey } from "../../../core/cache/core.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID[]} uuidArray
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {*} properties
 * @param {object} options
 * @param {"xlsx" | "csv" | "json"} options.format
 * @param {"raw" | "default"} [options.data_format]
 * @param {"markdown" | "html" | "plain"} [options.text_format]
 * @returns {Promise<Buffer>}
 */
export default async function (uuidArray, resource, properties, options) {
    try {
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
        let resourceData = [];
        switch (options.data_format) {
            case "raw":
                for (const uuid of uuidArray) {
                    resourceData.push(getResourceByKey(resource, "uuid", uuid));
                }
                properties = properties.filter(function (item) {
                    return item.id in resourceData.at(0);
                });
                break;
            case "default":
            default:
                const resourceAll = get(resource);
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
                                } catch (error) {}
                                break;
                            case "plain":
                                try {
                                    item[key] = htmlToPlain(value);
                                } catch (error) {}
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
                buffer = await create(properties, resourceData, options);
                break;
            case "json":
                const result = structuredClone(resourceData).map(
                    function (item) {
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
                    }
                );
                buffer = Buffer.from(JSON.stringify(result), "utf-8");
                break;
        }
        return buffer;
    } catch (error) {
        throw error;
    }
}
