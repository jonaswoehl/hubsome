import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import Handlebars from "handlebars";

import { addSessionCallback } from "@src/scripts/socket/connection.js";
import { getDataFromHash, getAsyncTag } from "@src/scripts/helper/shared.js";
import shared from "@src/scripts/shared/index.js";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    url: string,
    options: HelperOptions
): string {
    try {
        const uuid = shared.uuid.create();
        const data = options.data ? Handlebars.createFrame(options.data) : {};
        (async function (this: any) {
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
                    headers: getDataFromHash(options.hash, "header") ?? {}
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
