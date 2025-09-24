import type { HelperOptions } from "@types";

import Handlebars from "handlebars";

import { addSessionCallback } from "@src/scripts/socket/connection.js";
import { getDataFromHash, getAsyncTag } from "@src/scripts/helper/shared.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

export default function (
    this: any,
    route: string,
    options: HelperOptions
): string {
    try {
        const uuid = shared.uuid.create();
        if (/^\//gm.test(route)) {
            route = route.replace(/^\//gm, "");
        }
        (async function () {
            try {
                const t0 = performance.now();
                const hookRoute = `api/route/${route}`;
                let result;
                if (hookRoute in hook) {
                    // @ts-ignore
                    result = await hook[hookRoute](
                        options.data.root.session.id,
                        getDataFromHash(options.hash, "query")
                    );
                } else {
                    const [endpoint, action] = route.split("/");
                    if (!endpoint) {
                        throw "can not determine endpoint";
                    }
                    if (!action) {
                        throw "can not determine action";
                    }
                    result = await hook["api/route/registered"](
                        options.data.root.session.id,
                        endpoint,
                        action,
                        getDataFromHash(options.hash, "query"),
                        options.hash.method,
                        false
                    );
                }
                addSessionCallback(
                    options.data.root.session.id,
                    uuid,
                    options.fn(result),
                    "@hubsome/client/render-async"
                );
            } catch (error) {
                throw error;
            }
        })();
        if (options.data) {
            const data = Handlebars.createFrame(options.data);
            data.loading = true;
            options.data = data;
        }
        const tag = getAsyncTag(options.hash);
        const body = options.fn(this, options);
        return `<${tag} data-async-uuid="${uuid}">${body}</${tag}>`;
    } catch (error) {
        if (options.data) {
            const data = Handlebars.createFrame(options.data);
            data.loading = false;
            data.error = error;
            options.data = data;
        }
        return options.fn(this, options);
    }
}
