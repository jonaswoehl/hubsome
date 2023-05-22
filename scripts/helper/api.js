import * as config from "../../config.js";
import { addSocketCallback } from "../socket/connection.js";
import * as shared from "../shared/index.js"

export default function(route, options) {
    const uuid = shared.uuid.create()
    if (/^\//gm.test(route)) {
        route = route.replace(/^\//gm, "")
    }

    (async function() {
        process.env.NODE_TLS_REJECT_UNAUTHORIZED='0'

        const response = await fetch(`https://localhost:${config.app.port.https}/api/${route}`)
        const data = await response.json();
        const result = JSON.stringify(data)
        console.log(result)
        addSocketCallback(options.data.root.session.id, uuid, result, "_core/client/render-async")
    })()
    const tag = options.hash.loading && options.hash.loading === true ? "div" : "template";
    const body = options.fn(this)
    return `<${tag} data-async-uuid="${uuid}">${body}</${tag}>`
}