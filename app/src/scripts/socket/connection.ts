import crypto from "crypto";

import database from "../database/index.js";
import { getSessionSecret } from "@src/scripts/shared/secret.js";
import * as config from "@src/config.js";
import { withEditorCardAssetPart } from "@src/scripts/editor/card-asset.js";
import { isBackendListenerAllowed } from "@src/scripts/session/backend-access.js";
import socketFrontendRoute from "./frontend.js";
import socketBackendRoute from "./backend.js";
import core from "../core/index.js";
import shared from "../shared/index.js";
import { getIssuer, register } from "../session/registry.js";
import * as clientPage from "../session/client-page.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import theme from "@src/scripts/theme/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { isExtensionEnforcing, runAsMember } from "@src/scripts/member-access/enforce.js";
import type {
    ClientUUID,
    Environment,
    ListenerBackendMap,
    ListenerData,
    ListenerErrorLog,
    Session,
    SessionId,
    SocketClient,
    UUID,
    ListenerServerData,
    ListenerClientData
} from "@src/types/index.js";
import type { Application } from "express";
import type { Server as ServerHTTPS } from "https";
import type { Server as ServerHTTP } from "http";

export const socketExtension: Map<
    SessionId,
    Map<
        UUID,
        {
            data: any;
            route: string;
        }
    >
> = new Map();

/**
 * stores socket client objects by session and environment (e.g. one for session id 1 backend)
 */
export const socketSession: Map<
    SessionId,
    {
        [x in Environment]: SocketClient | null;
    }
> = new Map();

/**
 * stores all active listeners and their data grouped by sessions and environments
 */
const socketListener: Map<
    SessionId,
    {
        [x in Environment]: Map<UUID, ListenerServerData>;
    }
> = new Map();

/**
 * stores all active listeners and their data grouped by clients
 */
const clientListener: Map<ClientUUID, Map<UUID, ListenerServerData>> = new Map();

const clientAsync = new Map();

export const clientSocket: Map<ClientUUID, SocketClient> = new Map();

const clientCallbackQueue: Map<
    ClientUUID,
    Set<{
        uuid: UUID;
        data: any;
        route: string;
    }>
> = new Map();

/**
 * stores all active clients belonging to a session
 */
export const sessionClient: Map<SessionId, Set<ClientUUID>> = new Map();

export default function (
    serverHttp: ServerHTTP,
    serverHttps: ServerHTTPS,
    app?: Application
) {
    const socket = new core.server.websocket.Server(
        [serverHttp, serverHttps],
        app
    );

    socket.on("connection", async (socket) => {
        socket.session = await getSessionDataFromSocket(socket);
        const target = socket.namespace === "/backend" ? "backend" : "frontend";
        restoreIssuer(socket.session, target);
        registerSessionSocket(socket, target);
        registerClient(socket);
        socket.on(
            "listener",
            async (listenerData: ListenerData) => {
                try {
                    if (!clientListener.has(socket.handshake.client_uuid)) {
                        throw `client uuid not found in client listener map`;
                    }
                    const listenerClient = clientListener.get(
                        socket.handshake.client_uuid
                    );
                    const {
                        uuid,
                        target: clientTarget,
                        self,
                        trigger
                    } = listenerData;
                    if (!listenerClient?.has(uuid)) {
                        throw `${target} listener with uuid ${uuid} not found in client listener map for session id ${socket.session.session_id} and client uuid ${socket.handshake.client_uuid}`;
                    }
                    const { name, data } = listenerClient.get(uuid) ?? {};
                    if (!name) {
                        throw `can not get listener data for listener with uuid ${uuid}`;
                    }
                    const triggerData = trigger
                        ? listenerClient.get(trigger)?.data
                        : null;
                    const listenerOptions: Record<string, any> | null = trigger
                        ? { ...data, ...triggerData }
                        : data;
                    const listenerUtility = await core.context.listener.get(
                        socket.session.session_id,
                        socket.handshake.client_uuid,
                        target
                    );
                    const sharedUtility = await core.context.shared.get(
                        socket.session.session_id,
                        target
                    );

                    // every event the hooks of the listener record is attributed to the signed in issuer
                    const issuer = getIssuer(socket.session.session_id, target);
                    const timezone = core.cache.session.get(socket.session.session_id, target)?.session?.timezone ?? null;
                    runWithEventContext({ created_by: issuer?.uuid ?? null, timezone }, () => {
                        switch (target) {
                            case "frontend": {
                                const listeners = core.cache.theme.get("listener");
                                if (!listeners || !listeners[name]) {
                                    throw `listener ${name} for ${target} not found in theme`;
                                }
                                const cacheSession = core.cache.session.get(
                                    socket.session.session_id,
                                    target
                                );
                                if (!cacheSession) {
                                    throw `can not get cache for session ${socket.session.session_id}`;
                                }
                                // the request of the page the listener is on - another tab may have sent a later one
                                const listenerContext = clientPage.getContext(
                                    cacheSession, 
                                    clientPage.get(socket.handshake.client_uuid, socket.session.session_id)
                                );
                                const run = () => runListener(name, target, () => listeners[name]!.bind(self)(
                                    clientTarget,
                                    listenerOptions,
                                    listenerContext,
                                    { ...sharedUtility, ...listenerUtility }
                                ));
                                // the listeners of an extension that opts in write and read as the member of the session
                                const extensionCode = theme.active.getListenerExtension(name);
                                if (extensionCode && isExtensionEnforcing(extensionCode)) {
                                    const member = issuer && issuer.resource !== "guest" && isMemberTemplate(issuer.resource)
                                        ? { resource: issuer.resource, uuid: issuer.uuid }
                                        : null;
                                    runAsMember(member, extensionCode, run);
                                } else {
                                    run();
                                }
                                break;
                            }
                            case "backend": {
                                const listeners =
                                    core.cache.core.get<ListenerBackendMap>(
                                        "listener"
                                    );
                                if (!listeners || !listeners[name]) {
                                    throw `listener ${name} for ${target} not found in theme`;
                                }
                                if (!isBackendListenerAllowed(socket.session.data?.user?.uuid, name, listenerOptions)) {
                                    throw `the role of the user does not allow the listener ${name}`;
                                }
                                const listener = listeners[name];
                                runListener(name, target, () => listener.bind(self)(
                                    clientTarget,
                                    listenerOptions,
                                    { ...sharedUtility, ...listenerUtility }
                                ));
                                break;
                            }
                        }
                    });
                } catch (error) {
                    // console.log(error);
                }
            }
        );
        socket.on("session-timezone", async (timezone: unknown) => {
            try {
                await setSessionTimezone(socket, target, timezone);
            } catch(error) {
                console.error("unable to store the time zone of the session", error)
            }
        });
        socket.on("register-listener", (listenerArray: UUID[], callback) => {
            const {
                handshake: { client_uuid },
                session: { session_id }
            } = socket;
            if (!Array.isArray(listenerArray)) {
                return;
            }
            if (listenerArray.length === 0) {
                return;
            }
            const sessionListener: Map<UUID, ListenerServerData> = new Map([
                ...(socketListener.get(session_id)?.[target] ?? []),
                ...(clientPage.get(client_uuid, session_id)?.listener ?? [])
            ]);
            if (sessionListener.size === 0) {
                return;
            }
            const clientListenerMap =
                clientListener.get(client_uuid) ?? new Map();
            for (const uuid of listenerArray) {
                const listener = sessionListener.get(uuid);
                // one the client registered before stays as it is, although the session cleared it since
                if (listener) {
                    clientListenerMap.set(uuid, listener);
                }
            }
            clientListener.set(client_uuid, clientListenerMap);
            const listenerClientDataList: ListenerClientData[] = Array.from(sessionListener.values()).map((item) => {
                return {
                    uuid: item.uuid,
                    name: item.name,
                    alias: item.alias,
                    event: item.event,
                    for: item.for,
                    interval: item.interval,
                    of: item.of,
                    once: item.once,
                    target: item.target,
                    target_scope: item.target_scope,
                    timeout: item.timeout,
                    type: item.type
                }
            })
            callback(listenerClientDataList)
        });

        socket.on("register-async", (asyncArray: UUID[]) => {
            const {
                handshake: { client_uuid },
                session: { session_id }
            } = socket;
            if (!Array.isArray(asyncArray)) {
                return;
            }
            if (asyncArray.length === 0) {
                return;
            }
            const sessionCallback = socketExtension.get(session_id);
            for (const uuid of asyncArray) {
                if (!sessionCallback?.has(uuid)) {
                    clientAsync.set(uuid, client_uuid);
                    continue;
                }
                const { route, data } = sessionCallback.get(uuid) ?? {};
                if (!route || data === undefined || data === null) {
                    throw "can not find route or data";
                }
                addClientCallback(client_uuid, uuid, data, route);
                sessionCallback.delete(uuid);
            }
        });
    });

    socket.on("disconnection", (socket) => {
        // unregisterClient(socket);
        // clearSessionListener(socket.session.session_id, target);
        // unregisterSessionSocket(socket.session.session_id, target);
    });


    const namespaceFrontend = socket.of("/");
    namespaceFrontend.on("connection", (socket) => {
        // proceed to the actual socket routes
        socketFrontendRoute(socket, socket.session);
    });

    const namespaceBackend = socket.of("/backend");
    namespaceBackend.on("connection", async (socket) => {
        // make sure, that the requesting session has a signed in user
        if (!socket.session.data?.user?.uuid) {
            return
        }
        socketBackendRoute(socket, socket.session);
    });
}


/**
 * runs a listener of the website or of the backend and logs what it throws or rejects with, by its name - with
 * `LOG_LEVEL=debug` only
 */
export async function runListener(
    name: string,
    target: "frontend" | "backend",
    call: () => unknown,
    log: ListenerErrorLog | null = config.app.log_level === "debug" ? console.error : null
): Promise<void> {
    try {
        await call();
    } catch (error) {
        if (!log) return
        log(`[socket/connection] the ${target} listener '${name}' failed`, error);
    }
}

/**
 * gets the session id from the cookie of the websocket request - only if its signature is one of the session
 * secrets, as express-session checks it for a request
 */
export function getSessionIdFromSocket(socket: SocketClient): SessionId {
    const setting = core.cache.core.get("setting");
    const header = socket.handshake.headers.cookie;
    if (!header) {
        throw "no cookie found in socket request headers";
    }
    const name = setting.core.security.session.general.key;
    const cookie = header
        .split(";")
        .map(item => item.trim())
        .find(item => item.startsWith(`${name}=`));
    if (!cookie) {
        throw "no session cookie found in socket request headers";
    }
    let value: string;
    try {
        value = decodeURIComponent(cookie.slice(name.length + 1));
    } catch {
        throw "invalid session cookie";
    }
    const separator = value.lastIndexOf(".");
    if (!value.startsWith("s:") || separator < 0) {
        throw "invalid session cookie";
    }
    const sessionId = value.slice(2, separator);
    const signature = Buffer.from(value.slice(separator + 1));
    const valid = getSessionSecret().some(function (secret) {
        const expected = Buffer.from(
            crypto.createHmac("sha256", secret).update(sessionId).digest("base64").replace(/=+$/, "")
        );
        return expected.length === signature.length && crypto.timingSafeEqual(expected, signature);
    });
    if (!valid) {
        throw "invalid session cookie signature";
    }
    return sessionId;
}

/**
 * stores the time zone the browser reported in the session  
 * if the timezone does not match the one the site was rendered in, a rerender is triggered
 */
async function setSessionTimezone(
    socket: SocketClient,
    target: "frontend" | "backend",
    timezone: unknown
): Promise<void> {
    const timezoneValid = shared.date.validateTimezone(timezone);
    const sessionId = socket.session.session_id;
    if (!timezoneValid) {
        return;
    }
    // the session was read from the database when the socket connected, which is once per page - as
    // the time zone rarely changes, that copy usually settles it without another query
    if (socket.session.data?.timezone === timezoneValid) {
        return;
    }
    // read again before writing, as the copy of the socket may miss what changed since it connected
    const sessionStored = await database.session.data.getBySessionId(sessionId);
    if (!sessionStored?.data || sessionStored.data.timezone === timezoneValid) {
        return;
    }
    await database.session.data.updateData(sessionId, {
        ...sessionStored.data,
        timezone: timezoneValid
    });
    if (socket.session.data) {
        socket.session.data.timezone = timezoneValid;
    }
    const sessionCached = core.cache.session.get(sessionId, target, false);
    if (!sessionCached) {
        return;
    }
    sessionCached.session.timezone = timezoneValid;
    const listenerUtility = await core.context.listener.get(
        sessionId,
        socket.handshake.client_uuid,
        target
    );
    await listenerUtility.client.refresh();
}

/**
 * gets the raw session data from the database linked to a sockets session
 */
/**
 * puts the issuer of a stored session back into the session registry, which only lives in memory -
 * after a restart a page that stayed open reconnects its socket without a request that would do so,
 * and every listener asking for the issuer would fail until the page is reloaded
 */
function restoreIssuer(sessionData: Pick<Session, "session_id"> & { data?: Session["data"] | undefined }, target: "frontend" | "backend"): void {
    if (getIssuer(sessionData.session_id, target)) {
        return;
    }
    const issuer = sessionData.data?.issuer?.[target];
    if (!issuer || issuer.resource === "setup" || !issuer.uuid) {
        return;
    }
    // the backend only counts a signed in user, as the backend route does when it registers one
    if (target === "backend" && !sessionData.data?.signin?.backend) {
        return;
    }
    register(sessionData.session_id, issuer.resource, issuer.uuid);
}

async function getSessionDataFromSocket(
    socket: SocketClient
): Promise<Session> {
    const sessionId = getSessionIdFromSocket(socket);
    const sessionData = await database.session.data.getBySessionId(sessionId);
    if (!sessionData) {
        throw "no session data found";
    }
    return sessionData;
}

function registerClient(socket: SocketClient): void {
    clientSocket.set(socket.handshake.client_uuid, socket);
    if (!sessionClient.has(socket.session.session_id)) {
        sessionClient.set(socket.session.session_id, new Set());
    }
    sessionClient
        .get(socket.session.session_id)
        ?.add(socket.handshake.client_uuid);
    try {
        executeClientCallback(socket.handshake.client_uuid);
    } catch (error) { }
}

function unregisterClient(socket: SocketClient): void {
    clientSocket.delete(socket.handshake.client_uuid);
    if (sessionClient.has(socket.session.session_id)) {
        sessionClient
            .get(socket.session.session_id)
            ?.delete(socket.handshake.client_uuid);
    }
    clientListener.delete(socket.handshake.client_uuid);
}

/**
 * forgets what is kept of clients that will not connect again
 */
export function forgetClient(clientUuidAll: ClientUUID[]): void {
    for (const clientUuid of clientUuidAll) {
        clientSocket.delete(clientUuid);
        clientListener.delete(clientUuid);
        clientCallbackQueue.delete(clientUuid);
    }
}

export function addClientCallback(
    clientUuid: ClientUUID,
    callbackUuid: UUID,
    callbackData: any,
    callbackRoute: string
): void {
    if (!clientCallbackQueue.has(clientUuid)) {
        clientCallbackQueue.set(clientUuid, new Set());
    }
    clientCallbackQueue.get(clientUuid)?.add({
        uuid: callbackUuid,
        data: callbackData,
        route: callbackRoute
    });
    try {
        executeClientCallback(clientUuid);
    } catch (error) {
        let iteration = 0;
        const interval = setInterval(function () {
            try {
                executeClientCallback(clientUuid);
                clearInterval(interval);
            } catch (error) {
                iteration++;
                if (iteration === 5) {
                    clearInterval(interval);
                }
            }
        }, 1000);
    }
}

function executeClientCallback(clientUuid: ClientUUID): void {
    if (!clientCallbackQueue.has(clientUuid)) {
        throw `client ${clientUuid} not found in client callback queue`;
    }
    if (!clientSocket.has(clientUuid)) {
        throw `no socket for client ${clientUuid} found`;
    }
    const clientSocketInstance = clientSocket.get(clientUuid);
    if (!clientSocketInstance) {
        throw `no socket found for client uuid ${clientUuid}`;
    }
    const clientCallbacks = clientCallbackQueue.get(clientUuid);
    if (!clientCallbacks) {
        throw `no callbacks for client with uuid ${clientUuid} found`;
    }
    for (const { uuid, data, route } of clientCallbacks) {
        clientSocketInstance.emit(route, {
            status: "success",
            uuid,
            data
        });
    }
    clientCallbackQueue.delete(clientUuid);
}

export function addSessionCallback(
    sessionId: SessionId,
    callbackUuid: UUID,
    callbackData: any,
    callbackRoute: string
): void {
    // the block of a page that was sent before - with the styles and scripts of the cards of the editor it shows
    if (callbackRoute === "@hubsome/client/render-async" && typeof callbackData === "string") {
        callbackData = withEditorCardAssetPart(callbackData);
    }
    if (clientAsync.has(callbackUuid)) {
        addClientCallback(
            clientAsync.get(callbackUuid),
            callbackUuid,
            callbackData,
            callbackRoute
        );
    } else {
        if (!socketExtension.has(sessionId)) {
            socketExtension.set(sessionId, new Map());
        }
        socketExtension.get(sessionId)?.set(callbackUuid, {
            data: callbackData,
            route: callbackRoute
        });
    }
}

/**
 * keeps a listener bound in a page, so its element can fire it - with the page it is in, so the visit of another page
 * (which clears those of the session, see `clearSessionListener`) leaves it. without a page (e.g. a template rendered
 * by a listener) with the session
 */
export function addSessionListener(
    sessionId: SessionId,
    target: Environment,
    listenerServerData: ListenerServerData,
    clientUuid?: ClientUUID | null
) {
    const page = clientPage.get(clientUuid, sessionId);
    if (page) {
        page.listener.set(listenerServerData.uuid, listenerServerData);
        return;
    }
    if (!socketListener.has(sessionId)) {
        socketListener.set(sessionId, {
            frontend: new Map(),
            backend: new Map(),
            api: new Map()
        });
    }
    socketListener.get(sessionId)?.[target].set(listenerServerData.uuid, listenerServerData);
}

export function clearSessionListener(
    sessionId: SessionId,
    target: Environment
): void {
    if (!target) {
        target = "frontend";
    }
    if (!socketListener.has(sessionId)) {
        return;
    }
    const sessionListenerRegistry = socketListener.get(sessionId);
    if (!sessionListenerRegistry) {
        throw `no listener registry found for session with id ${sessionId}`;
    }
    sessionListenerRegistry[target] = new Map();
    // socketListener.set(sessionId, sessionListenerRegistry);
}

export function unregisterSessionSocket(
    sessionId: SessionId,
    target: Environment
): void {
    if (!target) {
        target = "frontend";
    }
    if (!socketSession.has(sessionId)) {
        return;
    }
    const dataset = socketSession.get(sessionId);
    if (!dataset) {
        throw `no socket registry dataset found for session with id ${sessionId}`;
    }
    dataset[target] = null;
    // socketSession.set(sessionId, dataset);
}

function registerSessionSocket(
    socket: SocketClient,
    target: Environment
): void {
    if (!socketSession.has(socket.session.session_id)) {
        socketSession.set(socket.session.session_id, {
            frontend: null,
            backend: null,
            api: null
        });
    }
    const dataset = socketSession.get(socket.session.session_id);
    if (!dataset) {
        throw `no socket registry dataset found for session with id ${socket.session.session_id}`;
    }
    dataset[target] = socket;
}
