import crypto from "crypto";
import path from "path";
import * as core from "../core/index.js";
import * as extension from "../extension/index.js";

import { socketExtension, executeSocketCallback } from "../socket/connection.js";

export default function(identifier, method, options) {
    try {
        const t0 = performance.now();
        const uuid = crypto.randomUUID();
        (async function() {
            const cacheCoreExtension = core.cache.core.get("extension");
            if (cacheCoreExtension === null) {
                return
            }
            const extensionIndex = cacheCoreExtension.findIndex(function(item) {
                return item.code === identifier
            });
            if (extensionIndex === -1) {
                throw "extension not found"
            }
            const themeActive = core.cache.theme.get("data");
            const extensionRoot = await import(path.join(themeActive.file.path_absolute, "extensions", "index.js"));
            const extensionContext = await extension.getContext(identifier);
            const sessionCache = core.cache.session.get(options.data.root.session.id);
            const coreContext = {...extensionContext, ...sessionCache};
            const templateOptions = {};
            for (const key in options.hash) {
                const regexOption = /option_/gm;
                if (regexOption.test(key)) {
                    templateOptions[key.replace(regexOption, "")] = options.hash[key]
                }
            }
            let data = null;
            const t1 = performance.now();
            if ("async" in options.hash && options.hash.async === true) {
                data = await extensionRoot[identifier][method](templateOptions, coreContext);
            } else {
                data = extensionRoot[identifier][method](templateOptions, coreContext);
            };
            console.log(`[scripts/helper/extension] ${identifier} executed method ${method} in ${performance.now() - t1} ms`);
            // call the callback to send the result to the client
            callback(data);
            function callback(data) {
                const result = options.fn(
                    {
                        ...this,
                        ...data
                    }
                );
                if (socketExtension.has(options.data.root.session.id) === false) {
                    socketExtension.set(options.data.root.session.id, []);
                }
                const callbackArray = socketExtension.get(options.data.root.session.id);
                callbackArray.push({
                    uuid: uuid,
                    data: result
                });
                socketExtension.set(options.data.root.session.id, callbackArray);
                executeSocketCallback(options.data.root.session.id);
            }
        })();
        // return the dom placeholder that will be replaced after successfull execution
        return `<template data-async-uuid="${uuid}" data-core-type="extension"></template>`
    } catch(error) {
        return error
    }
}