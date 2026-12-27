import type { UUID } from "crypto";
import type { SocketClient } from "./socket.js";
import type { APIResponse, ListenerTarget, ListenerClientData, HTTPMethod, ClientUUID, SocketResponse, SocketResponseClientRefresh } from "@types";
import type { HubsomeEventMap } from "./global.js";
// @ts-ignore
const socket: SocketClient = window.socket;

/**
 * resolves once the socket handshake has completed and a client uuid is assigned.  
 * `socket.on("connection", ...)` fires immediately if the handshake already completed by the time this runs, and otherwise waits for it
 */
const clientReady: Promise<ClientUUID> = new Promise(resolve => {
    socket.on("connection", () => resolve(socket.config.client_uuid!));
});

/**
 * reports the time zone of the browser, which the server shows dates in - on every connection, as
 * the server only renders the page again if it differs from the one of the session
 */
socket.on("connection", () => {
    try {
        socket.emit("session-timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
        // without it, dates are shown in the time zone the server is configured with
    }
});

/**
 * dispatches the client events exposed via `window.hubsome.on`
 */
const hubsomeEvents = new EventTarget();

/**
 * dispatches a hubsome event 
 */
function dispatchHubsomeEvent<K extends keyof HubsomeEventMap>(event: K, detail: HubsomeEventMap[K]) {
    hubsomeEvents.dispatchEvent(new CustomEvent(event, { detail }));
    switch (event) {
        case "refresh":
        case "render-async":
            hubsomeEvents.dispatchEvent(new CustomEvent("render"));
            break;
    }
}

/**
 * the id of the cookie banner hubsome generates - `consentBannerId` of `theme/consent-banner`, repeated here as the
 * runtime only imports types
 */
const consentBannerId = "hubsome-consent";

/**
 * shows the cookie banner hubsome generates again, with its settings open
 * @returns false if the page has no banner (none generated, or the theme brings its own)
 */
function openConsentBanner(): boolean {
    const banner = document.getElementById(consentBannerId);
    if (!banner) {
        return false;
    }
    banner.hidden = false;
    const details = banner.querySelector("details");
    if (details) {
        details.open = true;
    }
    return true;
}

/**
 * a link to `#hubsome-consent` or an element with `data-hubsome-consent="open"` opens the banner again - delegated to
 * the document, so it also covers footers written again by a refresh
 */
document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element
        ? event.target.closest(`a[href="#${consentBannerId}"], [data-hubsome-consent="open"]`)
        : null;
    if (trigger && openConsentBanner()) {
        event.preventDefault();
    }
});

window.hubsome = {
    consent: {
        open: openConsentBanner
    },
    on: (event, callback) => {
        const listener = (eventObject: Event) => callback((eventObject as CustomEvent).detail);
        hubsomeEvents.addEventListener(event, listener);
        // when registering a callback, the connection might have been already established, so the callback can be called immediately
        switch (event) {
            case "connection":
                if (!socket.config.handshake_complete) break;
                callback({ client_uuid: socket.config.client_uuid! } as HubsomeEventMap[typeof event]);
                break;
        }
        return () => hubsomeEvents.removeEventListener(event, listener);
    },
    fetchApi: async <T = void>(route: string, method: HTTPMethod, options?: Record<string,any>): Promise<APIResponse<T>> => {
        const clientUuid = await clientReady;
        const url = new URL(`${window.location.origin}/api/${route.startsWith("/") ? route.slice(1) : route}`);
        if (options && method === "get") {
            for (const key in options) {
                url.searchParams.set(key, options[key])
            }
        }
        const requestOptions: {
            method: string;
            headers: Record<string,any>;
            body?: string;
        } = {
            method: method.toUpperCase(),
            headers: {
                "Content-Type": "application/json",
                "x-hubsome-client-uuid": clientUuid
            }
        }
        switch (method) {
            case "patch":
            case "post":
            case "put":
                requestOptions.body = JSON.stringify(options);
                break;
        }
        const response = await fetch(url.toString(), requestOptions);
        const data = await response.json();
        return data
    }
}

interface ListenerForEventExtended extends Event {
    listener: {
        trigger: UUID;
        target: TargetData[] | null;
    }
}

interface EventSynthetic {
    preventDefault: () => void;
    target: HTMLElement | null;
}

class TargetData implements ListenerTarget {
    attributes: ListenerTarget["attributes"];
    tag: ListenerTarget["tag"];
    type: ListenerTarget["type"];
    value: ListenerTarget["value"];
    constructor(element: HTMLElement | HTMLInputElement) {
        this.attributes = {};
        for (const attribute of Array.from(element.attributes)) {
            this.attributes[attribute.name] = attribute.value || null
        }
        this.tag = element.tagName.toLowerCase();
        this.type = "type" in element ? element.type : null;
        switch (this.type) {
            case "checkbox":
                isInputElement(element);
                this.value = element.checked;
                break;
            case "number":
                isInputElement(element);
                this.value = parseFloat(element.value);
                break;
            default:
                this.value = "value" in element ? (element.value || null) : null;
                break;
        }

        function isInputElement(element: HTMLElement): asserts element is HTMLInputElement {
            if (!(element.tagName === "INPUT")) {
                throw "is no input element"
            }
        }
    }
}



socket.on("@hubsome/client/refresh", async (response: SocketResponseClientRefresh) => {
    const {
        html,
        css,
        js,
        url,
        query_selector,
        view_transition
    } = response.data;
    await updateSiteFragment(html, css, js, url, query_selector, view_transition);
    dispatchHubsomeEvent("refresh", { 
        url, 
        query_selector 
    });
});

socket.on("@hubsome/client/redirect", (response) => {
    const { url, query } = response.data;
    const urlNew = new URL(url);
    if (query) {
        for (const key in query) {
            urlNew.searchParams.set(key, query[key])
        }
    }
    window.location.href = urlNew.toString();
})

socket.on("@hubsome/client/reload", () => {
    window.location.reload()
})

// a file of the theme changed while it is developed (`APP_HOT_RELOAD`) - not in the backend, which has files of its own
socket.on("@hubsome/theme/change", (response: { data: { kind: "style" | "reload"; file: string[] } }) => {
    if (socket.config.namespace !== "/") {
        return;
    }
    if (response.data.kind !== "style") {
        window.location.reload();
        return;
    }
    // the assets of the theme are next to the runtime, below the root of the website - which may have a path of its own
    const asset = new URL("../assets/", import.meta.url);
    const sheets = [...document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet][href]")]
        .map(link => ({ link, url: new URL(link.href) }))
        .filter(({ url }) => url.origin === asset.origin && url.pathname.startsWith(asset.pathname));
    // every stylesheet of the theme - one may import the one that changed
    for (const { link, url } of sheets) {
        url.searchParams.set("v", String(Date.now()));
        const next = link.cloneNode() as HTMLLinkElement;
        next.href = url.toString();
        // the old one stays until the new one is there, so the page does not flash
        next.addEventListener("load", () => link.remove(), { once: true });
        next.addEventListener("error", () => next.remove(), { once: true });
        link.after(next);
    }
});

socket.on("@hubsome/client/focus", (response) => {
    if (response.data.focus) {
        document.querySelector(response.data.query_selector).focus()
    } else {
        document.querySelector(response.data.query_selector).blur()
    }
});

socket.on("@hubsome/client/value", (response) => {
    const element = document.querySelector(response.data.query_selector);
    if (!element) {
        return;
    }
    const value = response.data.value;
    if (typeof value === "boolean" && element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")) {
        element.checked = value;
        return;
    }
    (element as HTMLInputElement).value = value === null || value === undefined ? "" : String(value);
});

socket.on("@hubsome/client/delete-param", (response) => {
    // const urlCurrent = new URL(window.location);
    const urlCurrent = new URL(window.location.href);
    urlCurrent.searchParams.delete(response.data.key);
    window.history.pushState({}, "", urlCurrent);
})

socket.on("@hubsome/client/clear-params", () => {
    // const urlCurrent = new URL(window.location);
    const urlCurrent = new URL(window.location.href);
    const deleteKey: string[] = [];
    for (const key of urlCurrent.searchParams.keys()) {
        deleteKey.push(key)
    }
    for (const key of deleteKey) {
        urlCurrent.searchParams.delete(key)
    }
    window.history.pushState({}, "", urlCurrent);
})

socket.on("@hubsome/client/set-param", (response) => {
    // const urlCurrent = new URL(window.location);
    const urlCurrent = new URL(window.location.href);
    urlCurrent.searchParams.set(response.data.key, response.data.value);
    window.history.pushState({}, "", urlCurrent);
})

socket.on("@hubsome/client/render-async", (response) => {
    const target = document.querySelector(`[data-async-uuid="${response.uuid}"]`);
    if (!target) {
        resolveRefreshDeferred(response.uuid, response.data);
        return
    }
    const htmlRange = document.createRange().createContextualFragment(response.data);
    moveAsset(htmlRange);
    initializeListener(htmlRange);
    initializeAsync(htmlRange);
    // captured before inserting, the fragment is empty afterwards
    const elements = Array.from(htmlRange.children);
    elements.forEach(item => keepPartialScope(target, item));
    target.replaceWith(htmlRange);
    dispatchHubsomeEvent("render-async", { 
        uuid: response.uuid, 
        elements 
    });
});

socket.on("@hubsome/client/execute", (response) => {
    if (response.status !== "success") {
        return
    }
    try {
        // the method is a path into the window object - "my.nested.method" calls window.my.nested.method,
        // with the object that holds it as `this`
        const path = String(response.data.method).split(".");
        const name = path.pop() as string;
        const owner = path.reduce<any>((object, key) => object?.[key], window);
        if (typeof owner?.[name] !== "function") {
            console.warn(`client.execute: ${response.data.method} is not a function`);
            return
        }
        owner[name](...response.data.data);
    } catch (error) {
        console.error(error);
    }
});

socket.on("@hubsome/client/download", (response) => {
    switch (response.status) {
        case "success":
            return downloadBuffer(response.data.buffer, response.data.name);
    }
})

socket.on("@hubsome/client/add-class", (response: SocketResponse<{ query_selector: string, class: string }>) => {
    const { query_selector: querySelector, class: className } = response.data;
    for (const item of document.querySelectorAll<HTMLElement>(querySelector)) {
        item.classList.add(className)
    }
})

socket.on("@hubsome/client/remove-class", (response: SocketResponse<{ query_selector: string, class: string }>) => {
    const { query_selector: querySelector, class: className } = response.data;
    for (const item of document.querySelectorAll<HTMLElement>(querySelector)) {
        item.classList.remove(className)
    }
})

socket.on("connection", () => {
    initializeListener();
    initializeAsync();
    dispatchHubsomeEvent("connection", { 
        client_uuid: socket.config.client_uuid! 
    });
})

/**
 * function to add a temporary anchor element for instantly downloading a buffer
 */
function downloadBuffer(buffer: ArrayBuffer, fileName: string) {
    // convert the buffer to a file
    const blob = new Blob([buffer], { type: "buffer" });
    // append an anonymous link to the DOM for downloading the file
    const tempLink = document.createElement("a");
    tempLink.href = window.URL.createObjectURL(blob);
    tempLink.download = fileName;
    // start the download
    tempLink.click();
    // remove the temporary element from the DOM again
    tempLink.remove();
}

function initializeAsync(parentElement?: HTMLElement | DocumentFragment) {
    const target = parentElement ?? document;
    const templateElements: NodeListOf<HTMLElement> = target.querySelectorAll("[data-async-uuid]");
    if (templateElements.length === 0) {
        return
    }
    const asyncUuid = Array.from(templateElements).map((item) => {
        return item.dataset.asyncUuid
    })
    socket.emit("register-async", asyncUuid.length > 0 ? asyncUuid : null);
}

/** evaluates to true if not site html was yet replaced by listeners */
let isInitialSiteLoad: boolean = true;

const listenerMap: Map<string,ListenerClientData> = new Map();

/**
 * 
 */
/**
 * DOM handlers bound by `initializeListener`, per element and event.
 * the handler functions are recreated on every call (e.g. on each socket reconnect), so the previous one has to be kept to be removable,
 * otherwise every reconnect would add another handler and a single click would emit multiple times
 */
const boundListenerHandlers: WeakMap<HTMLElement, Map<string, EventListener>> = new WeakMap();
const boundMutationObservers: WeakMap<HTMLElement, MutationObserver> = new WeakMap();

function bindListenerHandler(element: HTMLElement, event: string, handler: EventListener) {
    const handlers = boundListenerHandlers.get(element) ?? new Map<string, EventListener>();
    const previousHandler = handlers.get(event);
    if (previousHandler) {
        element.removeEventListener(event, previousHandler);
    }
    element.addEventListener(event, handler);
    handlers.set(event, handler);
    boundListenerHandlers.set(element, handlers);
}

/** shared reference, so adding it repeatedly is deduplicated by the browser */
function preventDragoverDefault(event: Event) {
    event.preventDefault()
}

/**
 * finds the listener elements in the document whose listener data matches the predicate
 */
function queryListenerElements(predicate: (listenerData: ListenerClientData) => boolean): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>("[data-listener-uuid]")).filter((item) => {
        const listenerData = item.dataset.listenerUuid ? listenerMap.get(item.dataset.listenerUuid) : undefined;
        return listenerData ? predicate(listenerData) : false;
    });
}

function initializeListener(parentElement?: HTMLElement | DocumentFragment) {
    const target = parentElement ?? document;
    const listenerElements: NodeListOf<HTMLElement> = target.querySelectorAll("[data-listener-uuid]");
    const listeners = Array.from(listenerElements);
    if (target instanceof HTMLElement && target.dataset?.listenerUuid) {
        listeners.push(target)
    }
    if (listeners.length === 0) {
        return
    }
    // assign listener to client uuid
    const listenerUuid = listeners.map((item) => item.dataset.listenerUuid);
    socket.emit("register-listener", listenerUuid.length > 0 ? listenerUuid : null, (listenerClientData: ListenerClientData[]) => {
        listenerClientData.forEach((item) => listenerMap.set(item.uuid, item))
        for (const listener of listeners) {
            try {
                const timeout: number[] = [];
                const interval: number[] = [];
                const listenerUuid = listener.getAttribute("data-listener-uuid");
                if (!listenerUuid) throw "unable to get listener uuid";
                const listenerData = listenerMap.get(listenerUuid);
                if (!listenerData) throw `unable to get listener with uuid ${listenerUuid} from listener map`
                if (listenerData.of) {
                    continue
                }
                if (listenerData.for) {
                    const [ listenerTarget ] = queryListenerElements((item) => item.alias === listenerData.for);
                    if (!listenerTarget) throw `unable to find listener with name ${listenerData.for} in document`;
                    const listenerTargetData = listenerMap.get(listenerTarget.dataset.listenerUuid!);
                    if (!listenerTargetData) throw `unable to find listener with name ${listenerData.for} in listener map`;

                    if (!listenerTargetData.event) {
                        throw "no listener target event found"
                    }

                    const executeForListener = (event: Event) => {
                        event.preventDefault();

                        const executeDispatch = () => {
                            const eventObject = new Event(listenerTargetData.event, { cancelable: true });
                            listenerTarget.dispatchEvent(Object.assign(eventObject, {
                                listener: {
                                    trigger: listenerUuid,
                                    target: listenerData.target ? Array.from((listenerData.target_scope === "document" ? document : listener).querySelectorAll(listenerData.target)).map((item) => {
                                        return new TargetData(item as HTMLElement)
                                    }) : null
                                }
                            }));
                        }

                        if (listenerData.timeout) {
                            // clear all current timeouts
                            for (const item of timeout) {
                                window.clearTimeout(item)
                            }
                            // create a timeout and store the id for reference in the timout array
                            // avoids one socket request per key stroke
                            const timeoutID = window.setTimeout(executeDispatch, listenerData.timeout);
                            timeout.push(timeoutID);
                        } else {
                            executeDispatch();
                        }
                    }

                    switch (listenerData.event) {
                        case "init":
                            executeForListener(getListenerForOptions(listener));
                            break;
                        case "siteload":
                            if (!isInitialSiteLoad) {
                                continue;
                            }
                            executeListener(getListenerForOptions(listener));
                            continue;
                        case "drop":
                            listenerTarget.addEventListener("dragover", preventDragoverDefault)
                            break;
                        case "mutation":
                            break;
                    }
                    bindListenerHandler(listener, listenerData.event, executeForListener);

                    continue
                }

                function getListenerForOptions(target: HTMLElement): Event {
                    // @ts-ignore
                    return {
                        preventDefault: () => {
                            return true
                        },
                        target
                    }
                }

                switch (listenerData.event) {
                    case "init":
                        executeListener(getListenerForOptions(listener));
                        continue;
                    case "siteload":
                        if (!isInitialSiteLoad) {
                            continue;
                        }
                        executeListener(getListenerForOptions(listener));
                        continue;
                    case "drop":
                        listener.addEventListener("dragover", preventDragoverDefault)
                        break;
                    case "mutation":
                        boundMutationObservers.get(listener)?.disconnect();
                        const observer = new MutationObserver(function (mutationList, observer) {
                            executeListener(getListenerForOptions(listener))
                        });
                        observer.observe(listener, {
                            attributes: false,
                            childList: true,
                            subtree: true
                        })
                        boundMutationObservers.set(listener, observer);
                        break;
                }
                bindListenerHandler(listener, listenerData.event, executeListener as EventListener);

                function executeListener(event: EventSynthetic | Event | ListenerForEventExtended) {
                    event.preventDefault();
                    if (!listenerData) throw "no listener data"
                    if (listenerData.timeout) {
                        // clear all current timeouts
                        for (const item of timeout) {
                            window.clearTimeout(item)
                        }
                        // create a timeout and store the id for reference in the timout array
                        const timeoutID = window.setTimeout(executeSocket, listenerData.timeout);
                        timeout.push(timeoutID);
                    } else if (listenerData.interval) {
                        // clear all current intervals
                        for (const item of interval) {
                            window.clearInterval(item)
                        }
                        executeSocket();
                        // create an interval and store the id for reference in the interval array
                        const intervalId = window.setInterval(executeSocket, listenerData.interval);
                        interval.push(intervalId);
                    } else {
                        executeSocket();
                    }

                    async function executeSocket() {
                        if (!listenerData) throw "no listener data"
                        const eventTarget = event.target as HTMLElement;
                        if (!eventTarget) {
                            throw ""
                        }
                        // necessary in case a child element of the listener target triggers the event
                        const target = (eventTarget.dataset.listenerUuid ? event.target : eventTarget.closest("[data-listener-uuid]")) as HTMLElement;
                        if (!target) {
                            throw "can not find target"
                        }
                        const targetDefault = new TargetData(target);
                        let targetCustom: TargetData | TargetData[];
                        if (listenerData.target) {
                            targetCustom = [];
                            for (const item of Array.from((listenerData.target_scope === "document" ? document : target).querySelectorAll(listenerData.target)) as HTMLInputElement[]) {
                                const data = new TargetData(item);
                                switch (item.type) {
                                    case "file":
                                        if (item.dataset.listenerUuid && listenerMap.get(item.dataset.listenerUuid)?.type === "transfer") {
                                            continue
                                        }
                                        try {
                                            const file = item.files?.[0];
                                            if (!file) {
                                                throw "no file found"
                                            }
                                            // @ts-ignore
                                            data.value = {
                                                buffer: await readFile(item),
                                                name: file.name,
                                                size: file.size,
                                                type: file.type
                                            }
                                        } catch (error) { };
                                        break;
                                }
                                targetCustom.push(data)
                            }
                        }
                        emitSocket();
                        switch (listenerData.type) {
                            case "transfer":
                                if (!listenerData.alias) throw "no listener name for the transfer"
                                transferTarget(target, listenerData.alias);
                                return;
                        }

                        function emitSocket(trigger?: UUID) {
                            function isListenerForEventExtended(event: any): event is ListenerForEventExtended {
                                return event && typeof event === "object" && "listener" in event;
                            }

                            if (isListenerForEventExtended(event)) {
                                socket.emit("listener", {
                                    uuid: listenerUuid,
                                    target: event.listener.target ?? (targetCustom ?? targetDefault),
                                    self: `[data-listener-uuid="${listenerUuid}"]`,
                                    trigger: trigger ?? event.listener.trigger
                                });
                            } else {
                                // fallback for regular events not triggered via a "for" relation
                                socket.emit("listener", {
                                    uuid: listenerUuid,
                                    target: targetCustom ?? targetDefault,
                                    self: `[data-listener-uuid="${listenerUuid}"]`,
                                    trigger: trigger ?? null
                                });
                            }
                        }

                        // listeners declared with `of`, which are executed along with this listener
                        const listenerName = listenerData.alias;
                        if (listenerName) {
                            const listenerOf = queryListenerElements((item) => item.of === listenerName && item.event === listenerData.event);
                            for (const item of listenerOf) {
                                const listenerOfData = listenerMap.get(item.dataset.listenerUuid!)!;
                                switch (listenerOfData.type) {
                                    case "transfer":
                                        if (!listenerOfData.alias) {
                                            throw "unable to find listener name"
                                        }
                                        transferTarget(item as HTMLInputElement, listenerOfData.alias);
                                        break;
                                    default:
                                        emitSocket(listenerOfData.uuid as UUID);
                                        break;
                                }
                            }
                        }

                        /**
                         * 
                         */
                        async function transferTarget(item: HTMLElement | HTMLInputElement, receiveName: string) {
                            function isFileInput(element: any): element is HTMLInputElement {
                                if (!(element.tagName === "INPUT" && element.type === "file")) {
                                    return false
                                }
                                return true
                            }
                            if (!isFileInput(item)) {
                                throw "element is no file input"
                            }
                            const files = Array.from(item.files ?? []);
                            if (files.length === 0) {
                                throw ""
                            }
                            // the `data-transfer-*` attributes of the input go along with every file, e.g.
                            // `data-transfer-field="image"` as `field`
                            const transferData: Record<string, string> = {};
                            for (const [key, value] of Object.entries(item.dataset)) {
                                if (/^transfer[A-Z]/.test(key) && value !== undefined) {
                                    transferData[key.charAt(8).toLowerCase() + key.slice(9)] = value;
                                }
                            }
                            await new Promise(resolve => setTimeout(resolve, 500));
                            // one after the other - an input with `multiple` sends each of its files
                            for (const file of files) {
                                const { name, type, size } = file;
                                const transferOptions = {
                                    ...transferData,
                                    name,
                                    size,
                                    type
                                };
                                const buffer = await file.arrayBuffer();
                                await new Promise<void>(resolve => {
                                    socket.transfer(receiveName, buffer, transferOptions, meta => {
                                        if (meta.progress >= 100) {
                                            resolve();
                                        }
                                    });
                                });
                            }
                        }
                    }
                }
            } catch (error) { }
        }
    });
}

/**
 * 
 */
function readFile(item: HTMLInputElement) {
    return new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("loadend", (event) => {
            if (event.target?.readyState === FileReader.DONE) {
                if (!reader.result) {
                    throw ""
                }
                if (typeof reader.result === "string") {
                    throw "reader result must be of type Buffer"
                }
                resolve(reader.result)
            }
        }, false);
        const file = item.files?.[0];
        if (!file) {
            throw "no file in input found"
        }
        reader.readAsArrayBuffer(file);
    })
}

/**
 * what a style in the head belongs to: a partial, a card of the editor or a description - null for another element
 */
function getStyleOwner(node: Element): string | null {
    if (!(node instanceof HTMLStyleElement)) {
        return null;
    }
    const { partial, card, content } = node.dataset;
    return partial ? `partial:${partial}` : card ? `card:${card}` : content ? `content:${content}` : null;
}

/**
 * keeps an element within the css of the partials the one it replaces is an outermost element of - an async block that is
 * rendered on its own does not know the partial around it (`withPartialScope` of core/engine/extension/partial-scope)
 */
function keepPartialScope(current: Element, replacement: Element) {
    const name = "data-partial-scope";
    const scope = [replacement, current].flatMap(item => item.getAttribute(name)?.split(" ") ?? []);
    if (scope.length > 0) {
        replacement.setAttribute(name, Array.from(new Set(scope)).join(" "));
    }
}

/**
 * takes the css of the partials and of the cards of the editor out of an async block into the head, before the css of
 * the page - once for each - and runs the scripts of the cards
 */
function moveAsset(fragment: DocumentFragment) {
    for (const item of Array.from(fragment.querySelectorAll<HTMLStyleElement>("style[data-partial], style[data-card], style[data-content]"))) {
        const head = Array.from(document.head.children);
        const current = head.find(node => getStyleOwner(node) === getStyleOwner(item));
        if (current) {
            current.replaceWith(item);
            continue;
        }
        // the ones of the cards before those of the descriptions and the partials, as on a page that is loaded
        const next = [
            ...(item.dataset.card ? ["style[data-content]"] : []),
            ...(item.dataset.partial ? [] : ["style[data-partial]"]),
            'style[data-core-type="inject"]'
        ].join(", ");
        document.head.insertBefore(item, head.find(node => node.matches(next)) ?? null);
    }
    addCardScript(fragment);
}

/**
 * runs the scripts of the cards of the editor and of the descriptions some new html brings - each once, the document
 * keeps it. a script that ran before learns of new cards by the event `render`
 */
function addCardScript(source: ParentNode) {
    for (const item of Array.from(source.querySelectorAll<HTMLScriptElement>("script[data-card], script[data-content]"))) {
        item.remove();
        const { card, content } = item.dataset;
        if (document.querySelector(card ? `script[data-card="${CSS.escape(card)}"]` : `script[data-content="${CSS.escape(content!)}"]`)) {
            continue;
        }
        const script = document.createElement("script");
        script.type = "module";
        Object.assign(script.dataset, item.dataset);
        script.nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
        script.textContent = item.textContent;
        document.body.append(script);
    }
}

/**
 * brings the head of the document in line with the head of a rendered fragment - the css of a partial or a card
 * stays although the fragment does not show it: the document may, in a part the refresh does not replace
 */
async function updateHead(headUpdated: HTMLHeadElement): Promise<void> {
    const nodeCurrent = Array.from(document.head.children);
    const nodeKept = new Set<Element>();
    const stylesheetLoading: Promise<void>[] = [];
    // read before the elements are moved
    const ownerUpdated = new Set(Array.from(headUpdated.children, getStyleOwner));
    let nodePrevious: Element | null = null;
    for (const item of Array.from(headUpdated.children)) {
        const match = nodeCurrent.find(node => !nodeKept.has(node) && node.isEqualNode(item));
        if (match) {
            nodeKept.add(match);
            nodePrevious = match;
            continue;
        }
        if (item instanceof HTMLLinkElement && item.rel === "stylesheet") {
            stylesheetLoading.push(new Promise(resolve => {
                // a stylesheet that fails to load must not hold back the update
                item.addEventListener("load", () => resolve(), { once: true });
                item.addEventListener("error", () => resolve(), { once: true });
            }));
        }
        if (nodePrevious) {
            nodePrevious.after(item);
        } else {
            document.head.prepend(item);
        }
        nodePrevious = item;
    }
    await Promise.all(stylesheetLoading);
    for (const node of nodeCurrent) {
        const owner = getStyleOwner(node);
        if (!nodeKept.has(node) && (!owner || ownerUpdated.has(owner))) {
            node.remove();
        }
    }
}

/**
 *
 */
function updateSiteFragment(html: string, css: string | null, js: string | null, url: string, selector: string, viewTransition?: boolean): Promise<void> {
    const parser = new DOMParser();
    const documentUpdated = parser.parseFromString(html, "text/html");
    if (!viewTransition || typeof document.startViewTransition !== "function") {
        return update();
    }
    const transition = document.startViewTransition(update);
    // a transition the browser aborts - e.g. as the page is left or another one starts - rejects
    // these, while the update itself still runs. without a handler, they surface as unhandled errors
    transition.ready.catch(() => {});
    transition.finished.catch(() => {});
    // resolves once the DOM is updated, without waiting for the transition animation
    return transition.updateCallbackDone;

    /**
     * applies the rendered fragment to the current document
     */
    async function update() {
        await updateHead(documentUpdated.head);
        const regex = /\,\s/gm;
        if (regex.test(selector)) {
            for (const target of selector.split(regex)) {
                replace(target)
            }
        } else {
            replace(selector)
        }
        addCardScript(documentUpdated);
    }

    /**
     * 
     */
    function replace(selector: string) {
        isInitialSiteLoad = false;
        const replacements: HTMLElement[] = Array.from(documentUpdated.querySelectorAll(selector));
        const items = Array.from(document.querySelectorAll(selector));
        let index = 0;
        for (const item of items) {
            const replacement = replacements.at(index);
            if (!replacement) {
                break;
            }
            item.replaceWith(replacement);
            initializeListener(replacement);
            initializeAsync(replacement);
            index++;
        }
        if (index === items.length) {
            return;
        }
        // the rest is rendered inside an async block (e.g. `{{#api}}`), which the refreshed html only
        // holds as a placeholder - it is replaced once the content of the placeholders arrives
        const asyncUuid = Array.from(documentUpdated.querySelectorAll<HTMLElement>("[data-async-uuid]"))
            .map(item => item.dataset.asyncUuid)
            .filter((item): item is string => Boolean(item));
        if (asyncUuid.length === 0) {
            throw `can not find replacement at index ${index}`
        }
        deferRefresh({
            selector,
            url,
            items: items.slice(index),
            asyncUuid: new Set(asyncUuid)
        });
    }
}

/**
 * a refresh whose target is rendered inside an async block - see `updateSiteFragment`
 */
type RefreshDeferred = {
    selector: string;
    url: string;
    /** the elements still waiting for their replacement, in document order */
    items: Element[];
    /** the async blocks the replacements may be rendered in */
    asyncUuid: Set<string>;
};

const refreshDeferred: Set<RefreshDeferred> = new Set();

/**
 * waits for the content of the async blocks of a refresh - the server only sends it once the
 * client registered the placeholders
 */
function deferRefresh(refresh: RefreshDeferred) {
    refreshDeferred.add(refresh);
    socket.emit("register-async", Array.from(refresh.asyncUuid));
}

/**
 * replaces the elements of a deferred refresh with their counterparts in the content of an async
 * block - `uuid` is the async block that arrived, `html` its content
 */
function resolveRefreshDeferred(uuid: string, html: string) {
    for (const refresh of refreshDeferred) {
        if (!refresh.asyncUuid.delete(uuid)) {
            continue;
        }
        const fragment = document.createRange().createContextualFragment(html);
        moveAsset(fragment);
        const replacements = Array.from(fragment.querySelectorAll(refresh.selector));
        let replaced = false;
        while (refresh.items.length > 0 && replacements.length > 0) {
            const item = refresh.items.shift()!;
            const replacement = replacements.shift()!;
            keepPartialScope(item, replacement);
            item.replaceWith(replacement);
            initializeListener(replacement as HTMLElement);
            initializeAsync(replacement as HTMLElement);
            replaced = true;
        }
        // async blocks nested in this one may hold the rest
        const asyncNested = Array.from(fragment.querySelectorAll<HTMLElement>("[data-async-uuid]"))
            .map(item => item.dataset.asyncUuid)
            .filter((item): item is string => Boolean(item));
        if (refresh.items.length > 0 && asyncNested.length > 0) {
            for (const item of asyncNested) {
                refresh.asyncUuid.add(item);
            }
            socket.emit("register-async", asyncNested);
        }
        if (refresh.items.length === 0 || refresh.asyncUuid.size === 0) {
            refreshDeferred.delete(refresh);
            if (refresh.items.length > 0) {
                console.error(`can not find replacement for ${refresh.selector}`);
            }
        }
        if (replaced) {
            dispatchHubsomeEvent("refresh", {
                url: refresh.url,
                query_selector: refresh.selector
            });
        }
    }
}
/**
 * paypal subscription buttons of `{{paypal "button_subscription"}}`: the sdk for subscriptions is loaded once per
 * address, in a namespace of its own (an sdk for orders may be on the page as well). a button is rendered
 * on load and whenever one arrives through an async block or a refresh - an approved subscription goes to
 * the listener of the button through its input `subscription_id`
 */
type PaypalSubscriptionSdk = {
    Buttons(options: {
        style: Record<string, string | boolean>;
        createSubscription: (data: unknown, actions: { subscription: { create(options: { plan_id: string; custom_id?: string }): Promise<string> } }) => Promise<string>;
        onApprove: (data: { subscriptionID?: string }) => void;
        onError: (error: unknown) => void;
    }): { render(container: HTMLElement): Promise<void> };
};
const paypalSubscriptionSdk = new Map<string, Promise<PaypalSubscriptionSdk>>();

function loadPaypalSubscriptionSdk(src: string): Promise<PaypalSubscriptionSdk> {
    let loading = paypalSubscriptionSdk.get(src);
    if (!loading) {
        loading = new Promise(function (resolve, reject) {
            const script = document.createElement("script");
            script.src = src;
            script.dataset.namespace = "paypal_subscription";
            script.onload = function () {
                const sdk = (window as unknown as { paypal_subscription?: PaypalSubscriptionSdk }).paypal_subscription;
                sdk ? resolve(sdk) : reject(new Error("paypal sdk loaded without its namespace"));
            };
            script.onerror = function () {
                paypalSubscriptionSdk.delete(src);
                reject(new Error("paypal sdk could not be loaded"));
            };
            document.head.append(script);
        });
        paypalSubscriptionSdk.set(src, loading);
    }
    return loading;
}

async function initializePaypalSubscription(container: HTMLElement) {
    container.dataset.paypalInitialized = "true";
    const showError = function () {
        const error = container.querySelector<HTMLElement>(".paypal-subscription-error");
        if (error && container.dataset.errorText) {
            error.textContent = container.dataset.errorText;
            error.hidden = false;
        }
    };
    const { sdk, plan, customId } = container.dataset;
    const button = container.querySelector<HTMLElement>(".paypal-subscription-button");
    if (!sdk || !plan || !button) {
        return;
    }
    try {
        const paypal = await loadPaypalSubscriptionSdk(sdk);
        await paypal.Buttons({
            style: JSON.parse(container.dataset.style || "{}"),
            createSubscription: (data, actions) => actions.subscription.create({
                plan_id: plan,
                ...(customId ? { custom_id: customId } : {})
            }),
            onApprove: function (data) {
                const input = container.querySelector<HTMLInputElement>("input[name=subscription_id]");
                const trigger = container.querySelector<HTMLButtonElement>("button[data-listener-uuid]");
                if (!data.subscriptionID || !input || !trigger) {
                    showError();
                    return;
                }
                input.value = data.subscriptionID;
                trigger.click();
            },
            onError: function (error) {
                console.error(error);
                showError();
            }
        }).render(button);
    } catch (error) {
        console.error(error);
        showError();
    }
}

function initializePaypalSubscriptionAll() {
    for (const container of Array.from(document.querySelectorAll<HTMLElement>("[data-paypal-subscription]:not([data-paypal-initialized])"))) {
        void initializePaypalSubscription(container);
    }
}

initializePaypalSubscriptionAll();
hubsomeEvents.addEventListener("render", initializePaypalSubscriptionAll);

/**
 * stripe checkout buttons of `{{stripe}}`: a click asks hubsome for a checkout of stripe and sends the buyer
 * there. delegated from the document, so a button that arrives with an async block or a refresh works
 * without being initialized
 */
let stripeCheckoutButton: HTMLButtonElement | null = null;

socket.on("stripe/checkout-url", function (data: { url?: string }) {
    if (data?.url && /^https:\/\/checkout\.stripe\.com\//.test(data.url)) {
        window.location.assign(data.url);
        return;
    }
    stripeCheckoutFailed();
});
socket.on("stripe/checkout-error", function (data: Omit<HubsomeEventMap["checkout-error"], "provider">) {
    console.error(data?.error);
    dispatchHubsomeEvent("checkout-error", { ...data, provider: "stripe" });
    stripeCheckoutFailed();
});
// the buttons of paypal handle the error themselves (hook/payment_method/paypal/shared.ts) - the theme is told here
socket.on("paypal/order-error", function (data: Omit<HubsomeEventMap["checkout-error"], "provider">) {
    console.error(data?.error);
    dispatchHubsomeEvent("checkout-error", { ...data, provider: "paypal" });
});
socket.on("paypal/order-complete", function (data: Omit<HubsomeEventMap["checkout-complete"], "provider">) {
    dispatchHubsomeEvent("checkout-complete", { ...data, provider: "paypal" });
});

function stripeCheckoutFailed() {
    const button = stripeCheckoutButton;
    stripeCheckoutButton = null;
    if (!button) {
        return;
    }
    button.disabled = false;
    button.removeAttribute("aria-busy");
    if (button.dataset.errorText) {
        window.alert(button.dataset.errorText);
    }
}

document.addEventListener("click", function (event) {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-stripe-checkout]") : null;
    if (!button || button.disabled) {
        return;
    }
    event.preventDefault();
    stripeCheckoutButton = button;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    const returnPath = window.location.pathname;
    const paymentMethodUuid = button.dataset.paymentMethodUuid;
    if (button.dataset.stripeCheckout === "subscription") {
        socket.emit("stripe/create-subscription-checkout", {
            article_uuid: button.dataset.articleUuid,
            return_path: returnPath,
            ...(paymentMethodUuid ? { payment_method_uuid: paymentMethodUuid } : {})
        });
        return;
    }
    socket.emit("stripe/create-checkout", {
        type: button.dataset.stripeCheckout,
        uuid: button.dataset.uuid,
        return_path: returnPath,
        ...(paymentMethodUuid ? { payment_method_uuid: paymentMethodUuid } : {})
    });
});

