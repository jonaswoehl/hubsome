import type {
    BrowserEnvironment,
    ClientUUID,
    ListenerServerData,
    SessionCache,
    SessionConnection,
    SessionId,
    UUID
} from "@src/types/index.js";

import { create } from "@src/scripts/shared/uuid.js";

/**
 * the pages the visitors have open: what the server has to know of a single page to render it again or to run its
 * listeners. a session is shared by every tab of a browser, so none of this may be kept with the session - a tab would
 * be answered with the page opened last in another one.
 *
 * a page is identified by the uuid of its client (`connection.client_uuid`): it is created with the request, written
 * into the page, and the browser opens its socket with it (static/runtime/socket.ts) - also anew after a lost connection
 */
export type ClientPage = {
    session_id: SessionId;
    target: BrowserEnvironment;
    /** the request the page was rendered for, a copy of its own - the one of the session belongs to its latest request */
    connection: SessionConnection;
    site_url: Pick<SessionCache["site"]["url"], "path" | "base"> | null;
    inject: Record<string, any> | null;
    /** the name of the view and of the layout - written by the engine as it renders them, the view of the website by its route */
    view: string | null;
    layout: string | undefined;
    /** the data the route rendered the view with - a refresh renders it with the same */
    view_data: Record<string, any> | null;
    /** the values of `setTempValue` */
    temp: Record<string, any> | null;
    /** the listeners bound in the page */
    listener: Map<UUID, ListenerServerData>;
    /** the document in the browser that uses the page - a duplicated tab is another document of the same html */
    document: string | null;
    connected: boolean;
    /** since when the page is not connected */
    released_at: number;
};

type ClientPageData = Pick<ClientPage, "session_id" | "target" | "connection"> &
    Partial<Pick<ClientPage, "site_url" | "inject" | "view" | "view_data">>;

const page: Map<ClientUUID, ClientPage> = new Map();

/** the pages of a session - only those are searched as one is added */
const pageBySession: Map<SessionId, Set<ClientUUID>> = new Map();

/**
 * the listeners bound in a page before it is rendered (those of the cookie banner, which is part of `inject.footer`) - 
 * the page takes them as it is registered
 */
const listenerEarly: Map<ClientUUID, ListenerServerData[]> = new Map();

/** how many pages without a connection a session keeps, e.g. those of tabs that were closed or sleep */
const releasedMax = 100;

function add(clientUuid: ClientUUID, data: ClientPage): void {
    page.set(clientUuid, data);
    const pageSession = pageBySession.get(data.session_id) ?? new Set();
    pageBySession.set(data.session_id, pageSession.add(clientUuid));
    const released = [...pageSession].filter(item => !page.get(item)?.connected);
    if (released.length <= releasedMax) {
        return;
    }
    released.sort((a, b) => page.get(a)!.released_at - page.get(b)!.released_at);
    for (const item of released.slice(0, released.length - releasedMax)) {
        remove(item);
    }
}

function remove(clientUuid: ClientUUID): void {
    const sessionId = page.get(clientUuid)?.session_id;
    page.delete(clientUuid);
    if (!sessionId) {
        return;
    }
    const pageSession = pageBySession.get(sessionId);
    pageSession?.delete(clientUuid);
    if (pageSession?.size === 0) {
        pageBySession.delete(sessionId);
    }
}

function copyConnection(connection: SessionConnection): SessionConnection {
    return { 
        ...connection, 
        request: { 
            ...connection.request,
            query: connection.request.query ? { ...connection.request.query } : null
        } 
    };
}

/**
 * keeps a page as it is about to be rendered for a request
 */
export function register(data: ClientPageData): void {
    const clientUuid = data.connection.client_uuid;
    if (!clientUuid) {
        return;
    }
    // a request that renders another page in the end (e.g. the one of an error) keeps what is bound already
    const listener: ClientPage["listener"] = page.get(clientUuid)?.listener ?? new Map();
    for (const item of listenerEarly.get(clientUuid) ?? []) {
        listener.set(item.uuid, item);
    }
    listenerEarly.delete(clientUuid);
    add(clientUuid, {
        session_id: data.session_id,
        target: data.target,
        connection: copyConnection(data.connection),
        site_url: data.site_url ?? null,
        inject: data.inject ?? null,
        view: data.view ?? null,
        layout: undefined,
        view_data: data.view_data ?? null,
        temp: null,
        listener,
        document: null,
        connected: false,
        released_at: Date.now()
    });
}

/**
 * binds a listener in a page that is about to be rendered - or that is open already
 */
export function bindListener(clientUuid: ClientUUID, data: ListenerServerData): void {
    const item = page.get(clientUuid);
    if (item) {
        item.listener.set(data.uuid, data);
        return;
    }
    listenerEarly.set(clientUuid, [...(listenerEarly.get(clientUuid) ?? []), data]);
}

/**
 * the page of a client - only for the session it was rendered for, as the uuid comes from the browser
 */
export function get(clientUuid: ClientUUID | null | undefined, sessionId: SessionId): ClientPage | null {
    const item = clientUuid ? page.get(clientUuid) : null;
    return item?.session_id === sessionId ? item : null;
}

/**
 * the uuid a socket gets that asks for the one of its page: the same one, if the page was rendered for its session. a new
 * one with a copy of the page, if another document (a duplicated tab) is connected with it. a new one without a page, if
 * it is not known (anymore)
 */
export function claim(clientUuid: ClientUUID | null, document: string | null, sessionId: SessionId): ClientUUID {
    const item = get(clientUuid, sessionId);
    if (!clientUuid || !item) {
        return create() as ClientUUID;
    }
    if (item.connected && item.document !== document) {
        const copyUuid = create() as ClientUUID;
        add(copyUuid, {
            ...item,
            connection: { ...copyConnection(item.connection), client_uuid: copyUuid },
            temp: item.temp ? { ...item.temp } : null,
            listener: new Map(item.listener),
            document
        });
        return copyUuid;
    }
    item.document = document;
    item.connected = true;
    return clientUuid;
}

/**
 * marks a page as not connected - it stays, as the browser may connect again
 */
export function release(clientUuid: ClientUUID): void {
    const item = page.get(clientUuid);
    if (item) {
        item.connected = false;
        item.released_at = Date.now();
    }
}

/**
 * the pages that are connected, with their clients - of the website or of the backend
 */
export function getConnected(target: BrowserEnvironment): [ClientUUID, ClientPage][] {
    return [...page].filter(([, item]) => item.connected && item.target === target);
}

/**
 * drops the pages of the sessions that are gone and returns their clients - run by the scheduler
 */
export function sweep(isSessionActive: (sessionId: SessionId, target: BrowserEnvironment) => boolean): ClientUUID[] {
    const removed: ClientUUID[] = [];
    for (const [clientUuid, item] of page) {
        if (!item.connected && !isSessionActive(item.session_id, item.target)) {
            remove(clientUuid);
            removed.push(clientUuid);
        }
    }
    return removed;
}

/** 
 * the context of a session as a page of it sees it: with the request of the page instead of the latest one of the session 
 */
export function getContext(cacheSession: SessionCache, item: ClientPage | null): SessionCache {
    if (!item) {
        return cacheSession;
    }
    return {
        ...cacheSession,
        connection: item.connection,
        // the backend has none
        ...(item.site_url 
            ? { site: { ...cacheSession.site, url: { ...cacheSession.site.url, ...item.site_url } } } 
            : {}),
        ...(item.inject ? { inject: item.inject } : {}),
        _tmp: item.temp ?? undefined
    };
}
