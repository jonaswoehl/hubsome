import crypto from "crypto";
import path from "path";
import * as core from "../core/index.js";
import Handlebars from "handlebars";

import { addSessionCallback } from "../socket/connection.js";
import { getAsyncTag } from "./shared.js";

/**
 *
 * @param {string} identifier
 * @param {string} method
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string}
 */
export default function (identifier, method, options) {
    try {
        const uuid = crypto.randomUUID();
        (async function () {
            const cacheCoreExtension = core.cache.core.get("extension");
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
            const sessionCache = core.cache.session.get(
                options.data.root.session.id,
                "frontend",
                false
            );
            const templateOptions = {};
            for (const key in options.hash) {
                const regexOption = /option-/gm;
                if (regexOption.test(key)) {
                    templateOptions[key.replace(regexOption, "")] =
                        options.hash[key];
                }
            }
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
            const t1 = performance.now();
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
            function callback(data) {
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
        return error;
    }
}
