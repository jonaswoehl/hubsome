import type { Server as ServerHTTP } from "http";
import type { Server as ServerHTTPS } from "https";

import { WebSocketServer, type WebSocket } from "ws";
import { Readable } from "stream";

import shared from "@src/scripts/shared/index.js";
import type { Application } from "express";
import type {
    ClientUUID,
    SocketClient,
    SocketClientReceiveOptions,
    SocketClientRegistryDataset,
    SocketOnCallback,
    SocketServer,
    Setting,
    UUID,
    WebSocketExtended
} from "@src/types/index.js";
import type { IncomingMessage } from "http";
import { getSessionIdFromSocket } from "@src/scripts/socket/connection.js";
import core from "@src/scripts/core/index.js";
import * as config from "@src/config.js";

type EmitQueueDataset = {
    client_uuid: ClientUUID;
    packet: any[];
    once?: boolean;
};

export class Server implements SocketServer {
    on: SocketServer["on"];
    of: SocketServer["of"];
    use: SocketServer["use"];
    constructor(servers: (ServerHTTP | ServerHTTPS)[], app?: Application) {
        // for local testing, websocket connections are accepted on both the http and https server;  
        // both feed the same WebSocketServer instance so client/session state is not split across two servers
        const webSocketServer = new WebSocketServer({
            noServer: true,
            maxPayload: config.app.socket_payload_limit
        });
        for (const server of servers) {
            server.on("upgrade", (request, socket, head) => {
                if (!isOriginAllowed(request.headers.origin, request.headers.host)) {
                    socket.destroy();
                    return;
                }
                webSocketServer.handleUpgrade(
                    request,
                    socket,
                    head,
                    (webSocket) => webSocketServer.emit("connection", webSocket, request)
                );
            });
        }

        const clientRegistry: Map<ClientUUID, ClientRegistryDataset> =
            new Map();
        /** holds all registered listeners, independent of the namespace */
        const onQueue: Map<string, Map<UUID, OnQueueDataset>> = new Map();
        /** holds all on-uuids that are assigned to a namespace */
        const namespaceRegistry: Map<string, Set<UUID>> = new Map();
        const receiveQueue: Map<string, Map<any, ReceiveQueueDataset>> = new Map();
        const onceRegistry: Map<UUID, boolean> = new Map();
        const emitQueue: Map<UUID, EmitQueueDataset> = new Map();
        const useQueue: Map<UUID, Function> = new Map();
        const roomRegistry = new Map();

        const packetTypeMap = {
            0: "connection",
            1: "disconnection",
            2: "heartbeat",
            3: "handshake",
            4: "event",
            5: "callback",
            6: "error",
            7: "transfer"
        } as const;

        type PacketType = typeof packetTypeMap;
        type PacketTypeId = keyof PacketType;
        type PacketTypeName = PacketType[keyof PacketType];

        interface PacketOutgoing {
            type: PacketTypeId;
            uuid?: UUID;
            data?: any;
        }

        interface CallbackPacket extends PacketOutgoing {
            type: 5;
        }

        interface EventPacketOutgoing extends PacketOutgoing {
            type: 4;
            route: string;
        }

        interface ReceiveProgressPacket extends PacketOutgoing {
            type: 7;
            route: string;
            progress: number;
            received: boolean;
        }

        const packetErrorTypeMap = {
            0: "connection",
            1: "handshake",
            2: "namespace"
        } as const;

        type PacketErrorType = typeof packetErrorTypeMap;

        webSocketServer.on("headers", function (headers) { });

        webSocketServer.on("close", function () { });

        webSocketServer.on("error", function (error) { });

        webSocketServer.on("listening", function () { });

        webSocketServer.on("wsClientError", function (error) { });

        /**
         *
         */
        class ClientSocket implements SocketClient {
            handshake: SocketClient["handshake"];
            namespace: SocketClient["namespace"];
            session: SocketClient["session"];
            send: SocketClient["send"];
            on: SocketClient["on"];
            join: SocketClient["join"];
            emit: SocketClient["emit"];
            receive: SocketClient["receive"];
            off: SocketClient["off"];
            constructor(
                webSocket: WebSocketExtended,
                request: IncomingMessage,
                namespace?: string | null,
                clientUuid?: ClientUUID | null
            ) {
                if (!clientUuid) {
                    clientUuid = shared.uuid.create();
                }
                this.handshake = {
                    headers: request.headers,
                    client_uuid: clientUuid
                };
                this.session = {
                    session_id: getSessionIdFromSocket(this),
                    data: undefined
                };
                this.namespace = namespace ?? null;
                webSocket.handshake = this.handshake;

                this.send = function (data) {
                    webSocket.send(data);
                };
                this.on = (route: string, callback: Function) => {
                    registerOn(
                        this.handshake.client_uuid,
                        null,
                        this.namespace,
                        route,
                        callback
                    );
                };
                this.join = function (room: string) {
                    let namespace = null;
                    if (arguments.length > 1) {
                        namespace = arguments[0];
                        room = arguments[1];
                    }
                };
                this.emit = (route: string, data: any) => {
                    registerEmit(
                        clientUuid,
                        new EventPacketOutgoing(route, data)
                    );
                };
                this.receive = (
                    route: string,
                    callback: Function,
                    options?: SocketClientReceiveOptions
                ) => {
                    registerReceive(
                        clientUuid,
                        null,
                        this.namespace,
                        route,
                        callback,
                        options
                    );
                };
                this.off = (route: string) => {
                    off(route, this.namespace ?? undefined);
                };
            }
        }

        webSocketServer.on("connection", (webSocket, request) => {
            // handshake
            let clientSocket: ClientSocket;
            try {
                clientSocket = new ClientSocket(
                    webSocket as unknown as WebSocketExtended,
                    request
                );
            } catch (error) {
                // no session cookie, or one whose signature is none of the session secrets
                console.log(`[scripts/core/server/websocket] refused a connection: ${error}`);
                webSocket.close(1008, "invalid session");
                return;
            }
            const { client_uuid: clientUuid } = clientSocket.handshake;
            clientRegistry.set(
                clientUuid,
                new ClientRegistryDataset(clientSocket)
            );

            const executeDisconnection = async () => {
                const clientSocket = clientRegistry.get(clientUuid);
                if (!clientSocket) {
                    return;
                }
                for (const [emitUuid, emitDataset] of emitQueue.entries()) {
                    if (emitDataset.client_uuid === clientUuid) {
                        emitQueue.delete(emitUuid);
                    }
                }
                for (const [onRoute, onRouteQueue] of onQueue.entries()) {
                    for (const [onUuid, onDataset] of onRouteQueue.entries()) {
                        if (onDataset.client_uuid === clientUuid) {
                            onRouteQueue.delete(onUuid);
                            if (!clientSocket.namespace) {
                                continue;
                            }
                            const namespaceQueue = namespaceRegistry.get(
                                clientSocket.namespace
                            );
                            if (!namespaceQueue) {
                                throw `1 no queue for namespace ${clientSocket.namespace} found`;
                            }
                            for (const namespaceOnUuid of namespaceQueue) {
                                if (namespaceOnUuid === onUuid) {
                                    namespaceQueue.delete(onUuid);
                                }
                            }
                            namespaceRegistry.set(
                                clientSocket.namespace,
                                namespaceQueue
                            );
                        }
                    }
                    onQueue.set(onRoute, onRouteQueue);
                }
                for (const [
                    receiveRoute,
                    receiveRouteQueue
                ] of receiveQueue.entries()) {
                    for (const [
                        receiveUuid,
                        receiveDataset
                    ] of receiveRouteQueue.entries()) {
                        if (receiveDataset.client_uuid === clientUuid) {
                            receiveRouteQueue.delete(receiveUuid);
                        }
                    }
                    if (receiveRouteQueue.size === 0) {
                        receiveQueue.delete(receiveRoute);
                    }
                }
                try {
                    await executeEvent(
                        "disconnection",
                        null,
                        [clientSocket.webSocket],
                        clientUuid
                    );
                } catch (error) {
                    console.log(error);
                }
                clientRegistry.delete(clientUuid);
            };

            webSocket.on("message", async (emitData) => {
                try {
                    // decode the socket packet from the client side
                    const packet = new SocketPacketIncoming(emitData);
                    const {
                        type: packetType,
                        route: packetRoute,
                        data: packetData,
                        progress: packetProgress
                    } = packet;


                    if (!clientRegistry.has(clientUuid)) {
                        throw new SocketStatus(6, "client_not_found");
                    }
                    const { webSocket: clientSocket } =
                        clientRegistry.get(clientUuid) ?? {};
                    if (!clientSocket) {
                        throw "no client socket found";
                    }
                    // check if there is a listener on the requested namespace
                    if (
                        clientSocket.namespace &&
                        !namespaceRegistry.has(clientSocket.namespace)
                    ) {
                        throw new SocketStatus(6, "no_namespace");
                    }
                    // check if namespaces where registerted and get them, if so
                    const namespaceQueue = clientSocket.namespace
                        ? namespaceRegistry.get(clientSocket.namespace)
                        : null;
                    const processUse = async () => {
                        const useQueueRequest: Function[] = [];

                        switch (useQueue.size) {
                            case 0: {
                                // If there's no middleware, just execute the event and return.
                                try {
                                    // make sure a consumable event is only published when the packet type is an event
                                    if (packetType !== "event" || !packetRoute) {
                                        return
                                    }
                                    await executeEvent(
                                        packetRoute,
                                        clientSocket.namespace,
                                        packetData,
                                        clientUuid
                                    );
                                } catch (error) {
                                    console.log(error);
                                }
                                break;
                            }
                            default: {
                                // Collect all applicable middleware functions for this request.
                                for (const [
                                    useUuid,
                                    useCallback
                                ] of useQueue.entries()) {
                                    let useIsNamespaceDependent = false;
                                    for (const namespaceQueue of namespaceRegistry.values()) {
                                        if (namespaceQueue.has(useUuid)) {
                                            useIsNamespaceDependent = true;
                                            break;
                                        }
                                    }

                                    if (
                                        clientSocket.namespace &&
                                        useIsNamespaceDependent &&
                                        !namespaceQueue?.has(useUuid)
                                    ) {
                                        continue;
                                    }
                                    useQueueRequest.push(useCallback);
                                }

                                // Create a dispatch function to step through the middleware chain.
                                let index = 0;
                                const next = async (error?: Error) => {
                                    if (error && error instanceof Error) {
                                        throw new SocketStatus(
                                            6,
                                            "error",
                                            error.message
                                        )
                                    }
                                    // If we have processed all middlewares, execute the final event handler.
                                    if (index >= useQueueRequest.length) {
                                        try {
                                            // make sure a consumable event is only published when the packet type is an event
                                            if (packetType !== "event" || !packetRoute) {
                                                return
                                            }
                                            await executeEvent(
                                                packetRoute,
                                                clientSocket.namespace,
                                                packetData,
                                                clientUuid
                                            );
                                        } catch (error) {
                                            console.log(error);
                                        }
                                        // end the chain
                                        return;
                                    }

                                    // Get the current middleware and increment the index for the next call.
                                    const currentMiddleware = useQueueRequest.at(index);
                                    if (!currentMiddleware) {
                                        throw "no current middleware";
                                    }
                                    index++;

                                    // Execute the current middleware, passing it the "next" function, so it can interrupt or continue the chain
                                    await currentMiddleware(clientSocket, next);
                                };

                                // Start the middleware chain.
                                await next();
                                break;
                            }
                        }
                        
                    };

                    // check if the route is not an event
                    if (packetType !== "event") {
                        switch (packetType) {
                            case "connection":
                                break;
                            case "disconnection":
                                await executeDisconnection();
                                break;
                            case "heartbeat":
                                registerEmit(
                                    clientUuid,
                                    new HeartbeatPacket(),
                                    true
                                );
                                break;
                            case "handshake":
                                const { webSocket: webSocketBeforeHandshake } =
                                    clientRegistry.get(clientUuid) ?? {};
                                if (!webSocketBeforeHandshake) {
                                    throw "no websocket before handshake found";
                                }
                                clientRegistry.set(
                                    clientUuid,
                                    new ClientRegistryDataset(
                                        webSocketBeforeHandshake,
                                        true,
                                        packetData[0].namespace
                                    )
                                );
                                const { webSocket: clientSocket } =
                                    clientRegistry.get(clientUuid) ?? {};
                                try {
                                    await processUse();
                                    await executeEvent(
                                        "connection",
                                        packetData[0].namespace,
                                        [clientSocket],
                                        null
                                    );
                                } catch (error) {
                                    console.log(error);
                                }
                                registerEmit(
                                    clientUuid,
                                    new HandshakePacket(clientUuid),
                                    true
                                );
                                break;
                            case "transfer":
                                if (!packetData) {
                                    throw new SocketStatus(
                                        6,
                                        "invalid_packet",
                                        "receive packet missing data chunk"
                                    );
                                }
                                if (!packetRoute) {
                                    throw new SocketStatus(
                                        6,
                                        "invalid_packet",
                                        "packet is missing route"
                                    );
                                }
                                if (!packetProgress) {
                                    throw new SocketStatus(
                                        6,
                                        "invalid_packet",
                                        "transfer packet is missing progress information"
                                    );
                                }
                                if (!receiveQueue.has(packetRoute)) {
                                    throw new SocketStatus(
                                        6,
                                        "no_receive_listener"
                                    );
                                }
                                const receiveRouteQueue = receiveQueue.get(packetRoute);
                                if (!receiveRouteQueue) throw "receive route queue could not be found"
                                // a transfer only belongs to the receive listeners of the client that sends it
                                const receiveEntriesClient = Array.from(receiveRouteQueue.entries()).filter(([, receiveDataset]) => receiveDataset.client_uuid === clientUuid);
                                if (receiveEntriesClient.length === 0) {
                                    throw new SocketStatus(
                                        6,
                                        "no_receive_listener"
                                    );
                                }
                                for (const [
                                    receiveUuid,
                                    receiveDataset
                                ] of receiveEntriesClient) {
                                    switch (packetProgress) {
                                        case 0:
                                            receiveDataset.status =
                                                "in_progress";
                                            break;
                                        case 100:
                                            receiveDataset.status = "done";
                                            break;
                                    }
                                    receiveDataset.progress = packetProgress;
                                    const [
                                        packetDataBuffer,
                                        packetDataOptions
                                    ] = packetData;
                                    receiveDataset.buffer.push(
                                        Buffer.from(packetDataBuffer.flat())
                                    );
                                    if (receiveDataset.status === "done") {
                                        receiveDataset.buffer.push(null);
                                    }
                                    receiveRouteQueue.set(
                                        receiveUuid,
                                        receiveDataset
                                    );
                                    receiveQueue.set(
                                        packetRoute,
                                        receiveRouteQueue
                                    );
                                    let result = null;
                                    if (receiveDataset.status === "done") {
                                        switch (receiveDataset.options?.output) {
                                            case "stream":
                                                result = receiveDataset.buffer;
                                                break;
                                            case "buffer":
                                            default:
                                                const bufferChunks = [];
                                                for await (const chunk of receiveDataset.buffer) {
                                                    bufferChunks.push(chunk);
                                                }
                                                result = Buffer.concat(bufferChunks);
                                                break;
                                        }
                                    }
                                    const meta = {
                                        status: receiveDataset.status,
                                        progress: receiveDataset.progress
                                    };
                                    if (receiveDataset.status === "done") {
                                        // the listener stays registered, so the next transfer of the client starts with an empty buffer
                                        receiveDataset.reset();
                                    }
                                    receiveDataset.callback(
                                        meta,
                                        result,
                                        packetDataOptions ?? null
                                    );
                                }
                                registerEmit(
                                    clientUuid,
                                    new ReceiveProgressPacket(
                                        packetRoute,
                                        packetProgress
                                    ),
                                    true
                                );
                                break;
                            default:
                                return;
                        }
                        return;
                    }

                    const { handshake_complete: handshakeComplete } =
                        clientRegistry.get(clientUuid) ?? {};
                    if (!handshakeComplete) {
                        throw new SocketStatus(6, "handshake_incomplete");
                    }

                    await processUse();
                } catch (error) {
                    console.trace(error);
                    if (error instanceof SocketStatus) {
                        registerEmit(
                            (webSocket as unknown as WebSocketExtended)
                                .handshake.client_uuid,
                            new ErrorPacket(error.type, error.identifier),
                            true
                        );
                    }
                }
            });

            // the explicit disconnection packet is sent on "beforeunload", which is not reliably fired (e.g. by iOS Safari) and
            // can not be sent at all by a socket the browser already tore down - so a closed socket is cleaned up as well
            webSocket.on("close", async () => {
                try {
                    await executeDisconnection();
                } catch (error) {
                    console.log(error);
                }
            });

            webSocket.on("error", function (error) { });
        });

        webSocketServer.on("connection", (webSocket, request) => { });

        class SocketStatus {
            type: 6;
            identifier: string;
            message: string | null;
            constructor(type: 6, statusIdentifier: string, message?: string) {
                this.type = type;
                this.identifier = statusIdentifier;
                this.message = message ?? null;
            }
        }

        class SocketPacketIncoming {
            uuid: UUID;
            type: PacketTypeName;
            data: any;
            route: EventPacketOutgoing["route"] | null;
            progress: ReceiveProgressPacket["progress"] | undefined;
            received_at: Date;
            constructor(rawData: WebSocket.RawData) {
                this.uuid = shared.uuid.create();
                const string = rawData.toString();
                if (/^[0-9]/gm.test(string) === false) {
                    throw "received invalid packet";
                }
                const regexType = /^\d+/gm;
                const regexPacketHeader = /^.*?(?=\[)/gm;
                const packetHeader = regexPacketHeader.test(string)
                    ? (string.match(regexPacketHeader)?.[0] ?? null)
                    : string;
                if (!packetHeader) {
                    throw "can not parse icoming packet header";
                }
                const packetContent =
                    packetHeader !== string
                        ? string.replace(regexPacketHeader, "")
                        : null;

                this.type = packetTypeMap[parseInt(
                    packetHeader.match(regexType)?.[0] ?? ""
                ) as keyof PacketType];
                this.route = null;

                switch (this.type) {
                    case "handshake":
                        if (!packetContent) {
                            throw "no packet content found";
                        }
                        this.data = JSON.parse(packetContent);
                        break;
                    case "event":
                        if (!packetContent) {
                            throw "no packet content found";
                        }
                        this.route = packetHeader.replace(regexType, "");
                        this.data = parsePacket(packetContent);

                        function parsePacket(packetString: string) {
                            if (!packetString) {
                                return null;
                            }
                            const packetData = JSON.parse(packetString);
                            if (
                                /{"type":"Buffer","data":\[.*?\]/gm.test(
                                    packetString
                                )
                            ) {
                                type CheckItemForBufferCallback = (
                                    object: Record<string, any>,
                                    key: string,
                                    value: any
                                ) => void;

                                const checkItemForBuffer = (
                                    item: any,
                                    callback: CheckItemForBufferCallback
                                ) => {
                                    if (!item) {
                                        return;
                                    }
                                    if (Array.isArray(item)) {
                                        for (const arrayItem of item) {
                                            checkItemForBuffer(
                                                arrayItem,
                                                callback
                                            );
                                        }
                                        return;
                                    }
                                    if (typeof item !== "object") {
                                        return;
                                    }
                                    for (const key in item) {
                                        if (
                                            item[key] &&
                                            typeof item[key] === "object" &&
                                            Object.keys(item[key]).length ===
                                            2 &&
                                            item[key].type &&
                                            item[key].type === "Buffer" &&
                                            item[key].data
                                        ) {
                                            callback(item, key, item[key]);
                                        }
                                        if (
                                            item[key] !== null &&
                                            typeof item[key] == "object"
                                        ) {
                                            checkItemForBuffer(
                                                item[key],
                                                callback
                                            );
                                        }
                                    }
                                };
                                for (const item of packetData) {
                                    checkItemForBuffer(
                                        item,
                                        (
                                            object: Record<string, any>,
                                            key: string,
                                            value: any
                                        ) => {
                                            object[key] = Buffer.from(
                                                new Uint8Array(value.data)
                                            );
                                        }
                                    );
                                }
                            }
                            return packetData;
                        }
                        break;
                    case "transfer":
                        this.route = packetHeader.replace(/^\d+,\d+/gm, "");
                        this.progress = parseInt(
                            packetHeader.replace(/^.*,|[a-zA-Z]/gm, "")
                        );
                        this.data = packetContent
                            ? JSON.parse(packetContent)
                            : null;
                        break;
                }
                this.received_at = new Date();
            }
        }

        class HandshakePacket {
            type: 3;
            data: {
                client_uuid: ClientUUID;
            };
            constructor(clientUuid: ClientUUID) {
                this.type = 3;
                this.data = {
                    client_uuid: clientUuid
                };
            }
        }

        class ReceiveProgressPacket {
            type: 7;
            route: string;
            progress: number;
            received: boolean;
            constructor(route: string, progress: number) {
                this.type = 7;
                this.route = route;
                this.progress = progress;
                this.received = true;
            }
        }

        /**
         *
         */
        class HeartbeatPacket {
            type: 2;
            constructor() {
                this.type = 2;
            }
        }

        /**
         *
         */
        class ErrorPacket {
            type: 6;
            data: {
                type: 6;
                message: string;
            };
            constructor(errorType: 6, statusIdentifier: string) {
                this.type = 6;
                this.data = {
                    type: errorType,
                    message: statusIdentifier
                };
            }
        }

        /**
         *
         */
        class CallbackPacket {
            type: 5;
            uuid: UUID;
            data: any;
            route: string;
            constructor(callbackUuid: UUID, route: string, callbackData: any) {
                this.type = 5;
                this.uuid = callbackUuid;
                this.data = callbackData;
                this.route = route;
            }
        }

        /**
         *
         */
        class EventPacketOutgoing {
            type: 4;
            route: string;
            data: any;
            constructor(route: string, data: any) {
                this.type = 4;
                this.route = route;
                this.data = data;
            }
        }

        class ClientRegistryDataset implements SocketClientRegistryDataset {
            webSocket: SocketClientRegistryDataset["webSocket"];
            namespace: SocketClientRegistryDataset["namespace"];
            handshake_complete: SocketClientRegistryDataset["handshake_complete"];
            issued_at: SocketClientRegistryDataset["issued_at"];
            constructor(
                webSocket: ClientSocket,
                handshakeComplete?: boolean,
                namespace?: string | null
            ) {
                if (!namespace) {
                    namespace = null;
                }
                this.webSocket = {
                    ...webSocket,
                    namespace
                };
                this.namespace = namespace;
                this.handshake_complete = handshakeComplete ?? false;
                this.issued_at = new Date();
            }
        }

        class OnQueueDataset {
            client_uuid: ClientUUID | null;
            callback: Function;
            namespace: string | null;
            constructor(
                clientUuid: ClientUUID | null,
                callback: Function,
                namespace: string | null
            ) {
                this.client_uuid = clientUuid;
                this.callback = callback;
                this.namespace = namespace;
            }
        }

        class EmitQueueDataset implements EmitQueueDataset {
            client_uuid: ClientUUID;
            packet: PacketOutgoing;
            once?: boolean;
            constructor(
                clientUuid: ClientUUID,
                packet: PacketOutgoing,
                once?: boolean
            ) {
                this.client_uuid = clientUuid;
                this.packet = packet ?? [];
                if (once) {
                    this.once = once;
                }
            }
        }

        class ReceiveQueueDataset {
            client_uuid: ClientUUID;
            callback: Function;
            buffer!: Readable;
            status!: "pending" | "in_progress" | "done";
            progress!: number;
            options: SocketClientReceiveOptions | null;
            constructor(
                clientUuid: ClientUUID,
                callback: Function,
                options?: SocketClientReceiveOptions
            ) {
                this.client_uuid = clientUuid;
                this.callback = callback;
                this.options = options ?? null;
                this.reset();
            }
            /** prepares the dataset for the next transfer */
            reset() {
                this.buffer = new Readable();
                this.buffer._read = function (size) { };
                this.status = "pending";
                this.progress = 0;
            }
        }

        const processCallbackArguments = (
            route: string,
            data: any,
            clientUuid?: ClientUUID | null
        ) => {
            if (data === null) {
                return [];
            }
            const regexCallback = /^callback\//gm;
            const dataProcessed = [];
            for (const item of data) {
                if (clientUuid && regexCallback.test(item)) {
                    dataProcessed.push(
                        function (...data: any) {
                            emitCallback(
                                route,
                                clientUuid,
                                item.replace(regexCallback, ""),
                                data
                            );
                        }.bind(this)
                    );
                } else {
                    dataProcessed.push(item);
                }
            }
            return dataProcessed;
        };

        const getWebSocketByClient = (clientUuid: ClientUUID) => {
            if (!clientRegistry.has(clientUuid)) {
                throw "webSocket not found";
            }
            const { webSocket } = clientRegistry.get(clientUuid) ?? {};
            if (!webSocket) {
                throw `no websockets found for client with uuid ${clientUuid}`;
            }
            return webSocket;
        };

        const emitCallback = (
            route: string,
            clientUuid: ClientUUID,
            callbackUuid: UUID,
            data: any
        ) => {
            registerEmit(clientUuid, new CallbackPacket(callbackUuid, route, data));
        };

        const executeEmit = (emitUuid: UUID) => {
            const emitQueueDataset = emitQueue.get(emitUuid);
            if (!emitQueueDataset) {
                throw `no emit with uuid ${emitUuid} found`;
            }
            const { client_uuid: clientUuid, packet, once } = emitQueueDataset;
            const webSocket = getWebSocketByClient(clientUuid);
            const packetEncoded = encodePacket(packet);
            webSocket.send(packetEncoded);
            if (once) {
                emitQueue.delete(emitUuid);
            }
        };

        const encodePacket = (packet: PacketOutgoing) => {
            let { type, data } = packet;
            if (!type) {
                throw "no packet type provided";
            }
            let result = `${type}`;
            switch (type) {
                case 4:
                    if (!(packet instanceof EventPacketOutgoing)) {
                        throw "";
                    }
                    result += `,${packet.route}`;
                    break;
                case 5:
                    if (!(packet instanceof CallbackPacket)) {
                        throw "";
                    }
                    result += `,${packet.uuid},${packet.route}`;
                    break;
                case 7:
                    if (!(packet instanceof ReceiveProgressPacket)) {
                        throw "";
                    }
                    result += `,${packet.progress}${packet.route}`;
                    break;
            }
            if (!data) {
                return result;
            }
            if (!Array.isArray(data)) {
                data = [data];
            }
            const dataStringified = JSON.stringify(data);
            result += `${dataStringified}`;
            return result;
        };

        const registerEmit = (
            clientUuid: ClientUUID,
            packet: PacketOutgoing,
            once?: boolean
        ) => {
            const emitUuid = shared.uuid.create();
            emitQueue.set(
                emitUuid,
                new EmitQueueDataset(clientUuid, packet, once)
            );
            executeEmit(emitUuid);
            return emitUuid;
        };

        this.of = (namespace: string) => {
            if (!namespaceRegistry.has(namespace)) {
                namespaceRegistry.set(namespace, new Set());
            }
            return {
                on: (route, callback) => {
                    registerOn(null, null, namespace, route, callback)
                },
                use: (callback) => {
                    const uuid = shared.uuid.create();
                    useQueue.set(uuid, callback);
                    const namespaceQueue = namespaceRegistry.get(namespace);
                    if (!namespaceQueue) {
                        throw `namespace queue for namespace ${namespace} not found`
                    }
                    namespaceQueue.add(uuid)
                },
                off: (route) => {
                    off(route, namespace)
                }
            };
        };

        this.on = (route: string, callback: SocketOnCallback) => {
            registerOn(null, null, null, route, callback);
        }

        const registerOn = function (
            clientUuid: ClientUUID | null,
            /** the uuid identifying the listener */
            uuid: UUID | null,
            namespace: string | null,
            route: string,
            callback: Function
        ) {
            if (!onQueue.has(route)) {
                onQueue.set(route, new Map());
            }
            const routeQueue = onQueue.get(route);
            if (!routeQueue) {
                throw `can not find queue for route ${route}`;
            }
            for (const {
                callback: callbackOriginal,
                client_uuid: clientUuidOriginal
            } of routeQueue.values()) {
                if (
                    clientUuid === clientUuidOriginal &&
                    callbackOriginal.toString() === callback.toString()
                ) {
                    return;
                }
            }
            if (!uuid) {
                uuid = shared.uuid.create();
            }
            routeQueue.set(
                uuid,
                new OnQueueDataset(clientUuid, callback, namespace)
            );
            onQueue.set(route, routeQueue);
            if (namespace) {
                const namespaceQueue = namespaceRegistry.get(namespace);
                if (!namespaceQueue) {
                    throw `2 no queue for namespace ${namespace} found`;
                }
                namespaceQueue.add(uuid);
            }
        };

        const once = function (route: string, callback: Function) {
            let namespace = null;
            if (arguments.length > 2) {
                namespace = arguments[0];
                route = arguments[arguments.length - 2];
                callback = arguments[arguments.length - 1];
            }
            const uuid = shared.uuid.create();
            onceRegistry.set(uuid, false);
            registerOn(null, uuid, namespace, route, callback);
        };

        const off = (route: string, namespace?: string): void => {
            if (!onQueue.has(route)) {
                return;
            }
            const routeQueue = onQueue.get(route);
            if (!routeQueue) {
                throw `can not find queue for route ${route}`;
            }
            if (namespace) {
                const namespaceQueue = namespaceRegistry.get(namespace);
                if (!namespaceQueue) {
                    throw `3 no queue for namespace ${namespace} found`;
                }
                for (const listener of namespaceQueue) {
                    routeQueue.delete(listener);
                    namespaceQueue.delete(listener);
                }
                // overwrite
                namespaceRegistry.set(namespace, namespaceQueue);
                onQueue.set(route, routeQueue);
            }
            if (onQueue.get(route)?.size === 0) {
                onQueue.delete(route);
            }
        };

        this.use = function (callback) {
            const uuid = shared.uuid.create();
            useQueue.set(uuid, callback);
        };

        const registerReceive = (
            clientUuid: ClientUUID,
            uuid: UUID | null,
            namespace: string | null,
            route: string,
            callback: Function,
            options?: SocketClientReceiveOptions
        ) => {
            if (!receiveQueue.has(route)) {
                receiveQueue.set(route, new Map());
            }
            const routeReceiveQueue = receiveQueue.get(route);
            if (!routeReceiveQueue) throw "route receive queue could not be found"
            for (const {
                callback: callbackOriginal,
                client_uuid: clientUuidOriginal
            } of routeReceiveQueue.values()) {
                if (
                    clientUuid === clientUuidOriginal &&
                    callbackOriginal.toString() === callback.toString()
                ) {
                    return;
                }
            }
            if (!uuid) {
                uuid = shared.uuid.create();
            }
            routeReceiveQueue.set(
                uuid,
                new ReceiveQueueDataset(clientUuid, callback, options)
            );
            receiveQueue.set(route, routeReceiveQueue);
            if (namespace) {
                const namespaceQueue = namespaceRegistry.get(namespace);
                if (!namespaceQueue) {
                    throw `no queue for namespace ${namespace} found`;
                }
                namespaceQueue.add(uuid);
            }
        };

        const executeEvent = async function (
            route: string,
            packetNamespace: string | null,
            data: any,
            clientUuid: ClientUUID | null
        ) {
            // check, if there is a server-side listener for this route
            // if not, inform the client
            if (!onQueue.has(route)) {
                throw new SocketStatus(6, "no_listener_for_route");
            }
            // check if namespaces where registerted and get them, if so
            const namespaceQueue = packetNamespace
                ? namespaceRegistry.get(packetNamespace)
                : null;
            // process and prepare the arguments for the server-side "on" listener
            const callbackArguments = processCallbackArguments(
                route,
                data,
                clientUuid
            );
            // get all listeners for this route
            const routeOnQueue = onQueue.get(route);
            if (!routeOnQueue) {
                throw `can not find queue elements for route ${route}`;
            }
            if (routeOnQueue.size === 0) {
                throw new SocketStatus(6, "no_listener");
            }
            // iterate over all listeners for this route
            for (const [onUuid, onDataset] of routeOnQueue.entries()) {
                // if namespaces are used, check if the route listener uuid is part of the namespace, the request originates from
                if (packetNamespace) {
                    if (
                        onDataset.namespace &&
                        onDataset.namespace !== packetNamespace
                    ) {
                        continue;
                    }
                } else if (onDataset.namespace) {
                    continue;
                }
                if (clientUuid && clientUuid !== onDataset.client_uuid) {
                    continue;
                }
                if (onceRegistry.has(onUuid)) {
                    const executed = onceRegistry.get(onUuid);
                    if (executed) {
                        continue;
                    }
                    onceRegistry.set(onUuid, true);
                }
                // execute the route listener, if eligible
                onDataset.callback.constructor.name === "AsyncFunction"
                    ? await onDataset.callback(...callbackArguments)
                    : onDataset.callback(...callbackArguments);
            }
        };
    }
}

/**
 * whether a socket may be opened from a page of this origin - the host the request went to, or the address of the
 * instance (`APP_URL`, behind a proxy that sends another host)
 */
function isOriginAllowed(origin: string | undefined, host: string | undefined): boolean {
    if (!origin) {
        return true;
    }
    try {
        const { host: originHost, origin: originUrl } = new URL(origin);
        if (host && originHost === host) {
            return true;
        }
        const rootUrl = core.cache.core.get<Setting>("setting")?.core.link.root.url;
        return Boolean(rootUrl) && new URL(rootUrl).origin === originUrl;
    } catch {
        return false;
    }
}
