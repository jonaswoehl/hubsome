import { create } from "../shared/uuid.js";
import { cache as cacheTheme } from "../core/cache/theme.js"
import { addSocketSessionListener } from "../socket/connection.js";
import { getDataFromHash } from "./shared.js";
import Handlebars from "handlebars";

export default function (event, listener, options) {
    try {
        const listenerTheme = cacheTheme.get("listener");
        if (listenerTheme === null) {
            throw "no listeners found in theme"
        }
        if (listener in listenerTheme === false) {
            throw "listener not found in theme"
        }
        const eventValid = ["input", "click", "hover", "mouseover", "mousein", "mouseout", "intersect", "dragenter", "drop", "submit"];
        if (eventValid.includes(event) === false) {
            throw "invalid event"
        }
        const uuid = create();
        const listenerOptions = {
            timeout: options.hash.timeout && typeof options.hash.timeout === "number" ? options.hash.timeout : false,
            once: options.hash.once && options.hash.once === true ? true : false
        };
        addSocketSessionListener(options.data.root.session.id, options.data.engine.identifier, uuid, listener, event, getDataFromHash(options.hash, "option"), listenerOptions);
        const listenerDataset = [];
        listenerDataset.push(`data-listener-event="${event}"`);
        listenerDataset.push(`data-listener-uuid="${uuid}"`);
        if (options.hash.target) {
            listenerDataset.push(`data-listener-target="${options.hash.target}"`)
        }
        if (listenerOptions.timeout) {
            listenerDataset.push(`data-listener-timeout="${listenerOptions.timeout}"`)
        }
        return new Handlebars.SafeString(listenerDataset.join(" "))
    } catch (error) {
        console.log(error)
        return ""
    }
}

