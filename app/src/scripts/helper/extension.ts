import type { HelperScope } from "@types";
import crypto from "crypto";
import path from "path";
import Handlebars, { type HelperOptions } from "handlebars";

import core from "../core/index.js";
import { get, getContext } from "@src/scripts/session/client-page.js";
import { addSessionCallback } from "@src/scripts/socket/connection.js";
import { getAsyncTag, getDataFromHash } from "@src/scripts/helper/shared.js";
import type { Extension } from "@src/types/index.js";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    identifier: string,
    method: string,
    options: HelperOptions
): string {
    try {
        const uuid = crypto.randomUUID();
        (async function (this: any) {
            const cacheCoreExtension =
                core.cache.core.get<Extension>("extension");
            if (cacheCoreExtension === null) {
                return;
            }
            const extensionIndex = cacheCoreExtension.findIndex(
                function (item) {
                    return item.code === identifier;
                }
            );
            if (extensionIndex === -1) {
                throw "extension not found";
            }
            const themeActive = core.cache.theme.get("data");
            if (!themeActive) {
                throw "no active theme found";
            }
            const extensionRoot = await import(
                path.join(
                    themeActive.file.path_absolute,
                    "extensions",
                    "index.js"
                )
            );
            const contextExtension = await core.context.extension.get(
                identifier,
                options.data.root.session.id
            );
            const sessionId = options.data.root.session.id;
            const cacheSession = core.cache.session.get(sessionId, "frontend", false);
            // the request of the page the block is on - another tab may have sent a later one
            const sessionCache = cacheSession
                ? getContext(cacheSession, get(options.data.root.connection?.client_uuid, sessionId))
                : null;
            const templateOptions = getDataFromHash(options.hash, "option");
            // check if methold should be called synchronously
            if (
                "async" in options.hash === false ||
                options.hash.async !== true
            ) {
                const data = extensionRoot[identifier][method](
                    templateOptions,
                    sessionCache,
                    contextExtension
                );
                if (!options.fn) {
                    return;
                }
                const result = options.fn({
                    ...this,
                    ...data
                });
                addSessionCallback(
                    options.data.root.session.id,
                    uuid,
                    result,
                    "@hubsome/client/render-async"
                );
                return;
            }
            // method was called asynchronously
            const data = await extensionRoot[identifier][method](
                templateOptions,
                sessionCache,
                contextExtension
            );
            if (!options.fn) {
                return;
            }
            // call the callback to send the result to the client
            callback(data);
            function callback(this: any, data: any) {
                const result = options.fn({
                    ...this,
                    ...data
                });
                addSessionCallback(
                    options.data.root.session.id,
                    uuid,
                    result,
                    "@hubsome/client/render-async"
                );
            }
        })();
        if (options.data) {
            const data = Handlebars.createFrame(options.data);
            data.loading = true;
            options.data = data;
        }
        const body = options.fn(this, options);
        // return the dom placeholder that will be replaced after successfull execution
        const tag = getAsyncTag(options.hash);
        return `<${tag} data-async-uuid="${uuid}" data-core-type="extension">${body}</${tag}>`;
    } catch (error) {
        console.log(error);
        return "";
    }
}
