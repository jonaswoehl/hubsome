import { create } from "../shared/uuid.js";
import * as core from "../core/index.js";
import { addSessionListener } from "../socket/connection.js";
import { getDataFromHash } from "./shared.js";
import Handlebars from "handlebars";

/**
 *
 * @param {import("@hubsome/types").ListenerEvent} event
 * @param {string | null} listener
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string} the data attributes needed for the client listener functionality
 */
export default function (event, listener, options) {
    try {
        if (arguments.length === 2) {
            event = arguments[0];
            listener = null;
            options = arguments[1];
        }
        const listenerTheme =
            options.data.engine.identifier === "frontend"
                ? core.cache.theme.get("listener")
                : core.cache.core.get("listener");
        if (!listenerTheme) {
            throw "no listeners found in theme";
        }
        if (listener && listener in listenerTheme === false) {
            throw "listener not found in theme";
        }
        const eventValid = [
            "input",
            "click",
            "hover",
            "mouseover",
            "mousein",
            "mouseout",
            "intersect",
            "dragenter",
            "drop",
            "submit",
            "load",
            "init",
            "mutation",
            "focus"
        ];
        if (!eventValid.includes(event)) {
            throw "invalid event";
        }
        const uuid = create();
        const listenerOptions = {
            timeout:
                options.hash.timeout && typeof options.hash.timeout === "number"
                    ? options.hash.timeout
                    : false,
            once: options.hash.once ?? false
        };
        addSessionListener(
            options.data.root.session.id,
            options.data.engine.identifier,
            uuid,
            listener,
            event,
            getDataFromHash(options.hash, "option"),
            listenerOptions
        );
        const listenerDataset = [];
        listenerDataset.push(`data-listener-uuid="${uuid}"`);
        listenerDataset.push(`data-listener-event="${event}"`);
        if (options.hash.target) {
            listenerDataset.push(
                `data-listener-target="${options.hash.target}"`
            );
        }
        if (options.hash.target_scope) {
            listenerDataset.push(
                `data-listener-target-scope="${options.hash.target_scope}"`
            );
        }
        if (listenerOptions.timeout) {
            listenerDataset.push(
                `data-listener-timeout="${listenerOptions.timeout}"`
            );
        }
        if (options.hash.name) {
            listenerDataset.push(`data-listener-name="${options.hash.name}"`);
        }
        if (options.hash.for) {
            listenerDataset.push(`data-listener-for="${options.hash.for}"`);
        }
        if (options.hash.of) {
            listenerDataset.push(`data-listener-of="${options.hash.of}"`);
        }
        if (options.hash.type) {
            listenerDataset.push(`data-listener-type="${options.hash.type}"`);
        }
        return new Handlebars.SafeString(listenerDataset.join(" "));
    } catch (error) {
        return "";
    }
}
