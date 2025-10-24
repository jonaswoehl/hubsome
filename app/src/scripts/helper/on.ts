import type { HelperOptions, ListenerEvent } from "@types";

import Handlebars, { type SafeString } from "handlebars";

import { create } from "@src/scripts/shared/uuid.js";
import core from "@src/scripts/core/index.js";
import { addSessionListener } from "@src/scripts/socket/connection.js";
import { getDataFromHash } from "@src/scripts/helper/shared.js";

/**
 * constructs the data attributes needed for the client listener functionality
 */
export default function (
    event: ListenerEvent,
    listener: string | null,
    options: HelperOptions
): SafeString | string {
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
            "focus",
            "siteload"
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
        for (const property of [
            "target",
            "target_scope",
            "timeout",
            "interval",
            "name",
            "for",
            "of",
            "type"
        ]) {
            if (!options.hash[property]) {
                continue;
            }
            listenerDataset.push(
                `data-listener-${property.replaceAll("_", "-")}="${options.hash[property]}"`
            );
        }
        return new Handlebars.SafeString(listenerDataset.join(" "));
    } catch (error) {
        return "";
    }
}
