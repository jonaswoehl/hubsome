import * as config from "../../config.js";
import { addSocketCallback } from "../socket/connection.js";
import { getDataFromHash, getAsyncTag } from "./shared.js";
import * as shared from "../shared/index.js"
import Handlebars from "handlebars";

export default function(route, options) {
    const uuid = shared.uuid.create()
    if (/^\//gm.test(route)) {
        route = route.replace(/^\//gm, "")
    }
    (async function() {
        const t0 = performance.now();
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
        const url = new URL(`https://localhost:${config.app.port.https}/api/${route}`);
        const queryOption = getDataFromHash(options.hash, "query");
        if (queryOption) {
            for (const key in queryOption) {
                url.searchParams.set(key, queryOption[key])
            }
        };
        const response = await fetch(url, {
            headers: {
                "Authorization": "Bearer 7f74390d02fefc7729157f0d763768f760130666"
            }
        });
        const data = await response.json();
        const result = options.hash.raw ? options.fn(data) : options.fn(data.data);
        console.log(`api helper executed in ${performance.now() - t0} ms`)
        addSocketCallback(options.data.root.session.id, options.data.engine.identifier, uuid, result, "_core/client/render-async");
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = "1";
    })();
    if (options.data) {
        const data = Handlebars.createFrame(options.data);
        data.loading = true;
        options.data = data;
    }
    const tag = getAsyncTag(options.hash);
    const body = options.fn(this, options)
    return `<${tag} data-async-uuid="${uuid}">${body}</${tag}>`
}