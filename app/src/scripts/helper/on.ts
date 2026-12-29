import type { HelperScope } from "@types";
import type { HelperOptions, ListenerEvent, ListenerServerData } from "@types";

import Handlebars, { type SafeString } from "handlebars";

import { create } from "@src/scripts/shared/uuid.js";
import core from "@src/scripts/core/index.js";
import { addSessionListener } from "@src/scripts/socket/connection.js";
import { getDataFromHash } from "@src/scripts/helper/shared.js";
import { isBackendListenerAllowed } from "@src/scripts/session/backend-access.js";

export const eventValid = [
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
] as const;

export const scope: HelperScope = "shared";

/**
 * constructs the data attributes needed for the client listener functionality. in the backend a listener the role of
 * the user does not allow is not registered - its element gets `data-listener-denied` instead, by which the backend
 * hides it or shows a form as read only (see `initializeDenied` of its script)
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

        if (!eventValid.includes(event)) {
            throw "invalid event";
        }
        const data = getDataFromHash(options.hash, "option");
        const userUuid = options.data.root.session.user?.uuid;
        if (options.data.engine.identifier === "backend" && listener && userUuid && !isBackendListenerAllowed(userUuid, listener, data)) {
            return new Handlebars.SafeString("data-listener-denied");
        }
        const uuid = create();
        const listenerClientData: ListenerServerData = {
            uuid,
            name: listener,
            alias: options.hash.alias ?? null,
            event,
            target: options.hash.target ?? null,
            target_scope: options.hash.target_scope ?? null,
            timeout: options.hash.timeout ?? null,
            interval: options.hash.interval ?? null,
            for: options.hash.for ?? null,
            of: options.hash.of ?? null,
            type: options.hash.type ?? null,
            once: options.hash.once ?? null,
            data
        }
        addSessionListener(
            options.data.root.session.id,
            options.data.engine.identifier,
            listenerClientData,
            options.data.root.connection?.client_uuid
        );
        return new Handlebars.SafeString(`data-listener-uuid="${uuid}"`)
    } catch (error) {
        return "";
    }
}
