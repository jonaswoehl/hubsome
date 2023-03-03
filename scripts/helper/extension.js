import crypto from "crypto";
import path from "path";
import * as core from "../core/index.js";
import * as extension from "../extension/index.js";

import { socketExtension } from "../socket/connection.js";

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
                let counter = 1;
                // in case the socket is not yet initialized, retry every 100 ms
                const interval = setInterval(function() {
                    console.log(`[scripts/helper/extension] interval execution ${counter++}`)
                    if (socketExtension.has(options.data.root.session.id)) {
                        // send the rendered html via socket to the client
                        socketExtension.get(options.data.root.session.id).emit("render/async", {
                            uuid: uuid,
                            data: result
                        });
                        clearInterval(interval)
                        console.log(`[scripts/helper/extension] ${identifier} executed in ${performance.now() - t0} ms`)
                    }
                }, 20);
            }
        })();
        // return the dom placeholder that will be replaced after successfull execution
        return `<template data-async-uuid=${uuid}></template>`
    } catch(error) {
        return error
    }
}