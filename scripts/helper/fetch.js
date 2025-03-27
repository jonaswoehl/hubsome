import { addSessionCallback } from "../socket/connection.js";
import { getDataFromHash, getAsyncTag } from "./shared.js";
import * as shared from "../shared/index.js";
import Handlebars from "handlebars";

/**
 *
 * @param {string} url
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string}
 */
export default function (url, options) {
    try {
        const uuid = shared.uuid.create();
        const data = options.data ? Handlebars.createFrame(options.data) : {};
        (async function () {
            try {
                const urlObject = new URL(url);
                const query = getDataFromHash(options.hash, "query");
                if (query) {
                    for (const [key, value] of Object.entries(query)) {
                        if (options.hash.ignore_null && !value) {
                            continue;
                        }
                        urlObject.searchParams.append(key, value);
                    }
                }
                const response = await fetch(urlObject.toString(), {
                    method: options.hash.method ?? "get",
                    headers:
                        getDataFromHash(options.hash, "header") ?? undefined
                });
                const result = await response.json();
                data.loading = false;
                data.raw = JSON.stringify(result, null, 2);
                options.data = data;
                addSessionCallback(
                    options.data.root.session.id,
                    uuid,
                    options.fn(result, options),
                    "@hubsome/client/render-async"
                );
            } catch (error) {
                data.loading = false;
                data.error = error;
                options.data = data;
                addSessionCallback(
                    options.data.root.session.id,
                    uuid,
                    options.fn(this, options),
                    "@hubsome/client/render-async"
                );
            }
        }).bind(this)();
        data.loading = true;
        options.data = data;
        const tag = getAsyncTag(options.hash);
        const body = options.fn(this, options);
        return `<${tag} data-async-uuid="${uuid}">${body}</${tag}>`;
    } catch (error) {
        return "";
    }
}
