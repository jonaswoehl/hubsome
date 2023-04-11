import { create } from "../shared/uuid.js";
import { cache as cacheTheme } from "../core/cache/theme.js"
import { socketExtension, executeSocketCallback } from "../socket/connection.js";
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
        if (socketExtension.has(options.data.root.session.id) === false) {
            socketExtension.set(options.data.root.session.id, []);
        }
        const callbackArray = socketExtension.get(options.data.root.session.id);
        callbackArray.push({
            uuid: uuid,
            data: {
                event: event,
                listener: listener
            },
            route: "listener"
        });
        executeSocketCallback(options.data.root.session.id);
        return new Handlebars.SafeString(`data-listener="${listener}" data-listener-uuid="${uuid}"`)
    } catch(error) {
        return error
    }
}