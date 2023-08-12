import { addSocketCallback } from "../socket/connection.js";
import { getDataFromHash, getAsyncTag } from "./shared.js";
import * as shared from "../shared/index.js"
import Handlebars from "handlebars";
import hook from "../hook/index.js";

export default function(route, options) {
    try {
        const uuid = shared.uuid.create()
        if (/^\//gm.test(route)) {
            route = route.replace(/^\//gm, "")
        }
        (async function() {
            const t0 = performance.now();
            const result = await hook["api/route/article/get"](options.data.root.session.id, getDataFromHash(options.hash, "query"));
            console.log(`[helper/api] executed within ${performance.now() - t0} ms`)
            addSocketCallback(options.data.root.session.id, options.data.engine.identifier, uuid, options.fn(result), "_core/client/render-async");
        })();
        if (options.data) {
            const data = Handlebars.createFrame(options.data);
            data.loading = true;
            options.data = data;
        }
        const tag = getAsyncTag(options.hash);
        const body = options.fn(this, options)
        return `<${tag} data-async-uuid="${uuid}">${body}</${tag}>`
    } catch(error) {
        console.log("ERROR AT API HELPER", error)
        return options.fn(error)
    }
}