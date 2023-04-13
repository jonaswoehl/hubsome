import { create } from "../shared/uuid.js";
import { cache as cacheTheme } from "../core/cache/theme.js"
import { socketListener } from "../socket/connection.js";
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
        const eventValid = ["input", "click", "hover", "mouseover", "mousein", "mouseout"];
        if (eventValid.includes(event) === false) {
            throw "invalid event"
        }
        const uuid = create();
        socketListener.set(uuid, {
            name: listener,
            event: event,
            data: getDataFromHash(options.hash)
        });
        return new Handlebars.SafeString(`data-listener-event="${event}" data-listener-uuid="${uuid}"`)
    } catch (error) {
        return error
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