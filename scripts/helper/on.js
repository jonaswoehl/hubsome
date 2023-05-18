import { create } from "../shared/uuid.js";
import { cache as cacheTheme } from "../core/cache/theme.js"
import { addSocketSessionListener } from "../socket/connection.js";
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
        const eventValid = ["input", "click", "hover", "mouseover", "mousein", "mouseout", "intersect", "dragenter", "submit"];
        if (eventValid.includes(event) === false) {
            throw "invalid event"
        }
        const uuid = create();
        const listenerOptions = {
            timeout: options.hash.timeout && typeof options.hash.timeout === "number" ? options.hash.timeout : false,
            once: options.hash.once && options.hash.once === true ? true : false
        };
        addSocketSessionListener(options.data.root.session.id, uuid, listener, event, getDataFromHash(options.hash), listenerOptions);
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

/**
 * 
 * @param { object } hash 
 * @returns 
 */
function getDataFromHash(hash) {
    // check if any hashes where provided via the view
    if (Object.keys(hash).length === 0) {
        return null
    }
    const result = {};
    for (const key in hash) {
        const regexIdentifier = /^data-/gm;
        if (regexIdentifier.test(key)) {
            result[key.replace(regexIdentifier, "")] = hash[key]
        }
    }
    // return null if no hashes with "data-" prefix where found
    if (Object.keys(result).length > 0) {
        return result
    }
    return null
}