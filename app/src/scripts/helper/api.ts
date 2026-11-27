import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import Handlebars from "handlebars";
import path from "path";

import { addSessionCallback } from "@src/scripts/socket/connection.js";
import { getDataFromHash, getAsyncTag } from "@src/scripts/helper/shared.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    route: string,
    options: HelperOptions
): string {
    try {
        const uuid = shared.uuid.create();
        const context = this;
        if (/^\//gm.test(route)) {
            route = route.replace(/^\//gm, "");
        }
        (async function () {
            try {
                const t0 = performance.now();
                const hookRoute = path.join("api/route", route);
                let result;
                if (hookRoute in hook) {
                    // @ts-ignore
                    result = await hook[hookRoute](
                        options.data.root.session.id,
                        getDataFromHash(options.hash, "query")
                    );
                } else {
                    result = await hook["api/route/registered"](
                        null,
                        options.data.root.session.id,
                        path.join("", route),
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
                // the placeholder is replaced by the `{{else}}` of the block, with the error as `@error` -
                // or by nothing for a block without one
                console.error(`[helper/api] ${route}:`, error);
                try {
                    const data = Handlebars.createFrame(options.data ?? {});
                    data.loading = false;
                    data.error = error;
                    addSessionCallback(
                        options.data.root.session.id,
                        uuid,
                        options.inverse(context, { data }),
                        "@hubsome/client/render-async"
                    );
                } catch (errorRender) {
                    console.error(`[helper/api] ${route}: the error state could not be rendered`, errorRender);
                }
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
