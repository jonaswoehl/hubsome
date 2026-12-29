import type { UUID } from "crypto";

interface PacketTypeMap {
    0: "connection",
    1: "disconnection",
    2: "heartbeat",
    3: "handshake",
    4: "event",
    5: "callback",
    6: "error",
    7: "transfer"
}

type PacketTypeId = keyof PacketTypeMap;
type PacketType = PacketTypeMap[keyof PacketTypeMap];

interface SocketClientConfig {
    url: string;
    connected: boolean;
    initialized: boolean;
    handshake_complete: boolean;
    client_uuid: string | null;
    namespace: string | null;
}

interface EmitDataset {
    type: PacketTypeId;
    data: any;
    packet: any;
    once: boolean;
    force: boolean;
    progress: number | undefined;
}

interface TransferCallbackOptions {
    status: TransferPacket["status"];
    progress: TransferPacket["progress"];
}

interface TransferPacket {
    route: string;
    buffer_chunked: any[];
    options: {
        name: string;
        size: number;
        type: string;
    };
    callback: (meta: TransferCallbackOptions) => void | undefined;
    status: "pending" | "done";
    progress: number;
}

export class SocketClient {
    config: SocketClientConfig;
    /**
     * the uuid of the page, which the server wrote into it (`connection.client_uuid`): every connection of the page asks for
     * it, so the server knows which page a socket belongs to. the server may answer with another one, see `claim` of
     * `scripts/session/client-page`
     */
    private pageUuid: string | null;
    /** this document - a duplicated tab has the uuid of the page as well, but is another one */
    private documentUuid: string = crypto.randomUUID();

    constructor(namespace: string, options?: { client_uuid?: string | null }) {

        this.pageUuid = options?.client_uuid || null;
        this.config = {
            url: `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`,
            connected: false,
            initialized: false,
            handshake_complete: false,
            client_uuid: null,
            namespace: namespace ?? null
        };

        window.addEventListener("beforeunload", () => {
            this.registerEmit(1, null, null, true, true)
        });

        // close the socket ourselves before the browser suspends the document, e.g. when navigating away and the page is kept in the back-forward cache
        // a socket that is already closed is skipped by the suspension, which is what otherwise logs "WebSocket is closed due to suspension"
        window.addEventListener("pagehide", () => {
            if (!this.webSocket) {
                return
            }
            this.disconnect();
            // a connection attempt that was still in flight is gone as well
            // resetting the flag here instead of relying on the "close" event, which may no longer be delivered once the document is suspended
            this.connecting = false;
        });

        // the browser can also force-close an open websocket when the tab/renderer gets suspended (backgrounded, device sleep)
        // reconnect proactively once the page becomes visible/active again, instead of waiting for the next outgoing emit() to notice
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") {
                this.ensureConnected();
            }
        });
        window.addEventListener("pageshow", () => {
            this.ensureConnected();
        });

        this.connect();
    }

    public emit = async (route: string, ...data: any) => {
        await this.ensureConnected();
        this.registerEmit(4, route, data, true, false);
    };

    /**
     * ensures an active websocket connection to the server
     */
    private ensureConnected = async () => {
        if (!this.config.initialized || this.connecting) {
            return
        }
        // the socket can already be dead without the "close" event having fired, e.g. when the browser tore it down while suspending the page
        // so the actual readyState decides as well, not just the connected flag
        const socketState = this.webSocket?.readyState;
        if (this.config.connected && (socketState === WebSocket.CONNECTING || socketState === WebSocket.OPEN)) {
            return
        }
        try {
            await this.connect()
        } catch (error) { }
    }

    public on = (route: string, callback: (...data: any) => void) => {
        this.registerOn(null, route, callback);
    };

    public listen = (route: string, callback: () => void) => {
        this.registerListen(null, route, callback);
    };

    public onAny = (callback: () => void) => {
        this.onAnyQueue.set(crypto.randomUUID(), callback);
    }

    public transfer = (route: string, buffer: ArrayBuffer, options: TransferPacket["options"], callback?: TransferPacket["callback"]) => {
        this.ensureConnected();
        this.registerTransfer(null, route, buffer, options, callback);
    }

    private SocketPacketIncoming = class {
        uuid: UUID | undefined;
        type: PacketTypeId;
        route: string | undefined;
        data: any;
        progress: number | undefined;
        received_at: Date;
        constructor(string: any) {
            try {
                if (typeof string !== "string") {
                    string = string.toString()
                }
                if (/^[0-9]/gm.test(string) === false) {
                    throw "received invalid packet"
                }
                const regexType = /^\d+/gm;
                const regexPacketHeader = /^.*?(?=\[)/gm;
                const packetHeader = regexPacketHeader.test(string) ? string.match(regexPacketHeader)[0] : string;
                const packetContent = string.replace(regexPacketHeader, "");
                this.type = parseInt(packetHeader.match(regexType)[0]) as PacketTypeId;
                switch (this.type) {
                    case 3:
                        this.data = this.parsePacket(packetContent)
                        break;
                    case 4:
                        this.route = packetHeader.replace(regexType, "").replace(/^,/gm, "");
                        this.data = this.parsePacket(packetContent)
                        break;
                    case 5:
                        const [ uuid, route ] = packetHeader.replace(regexType, "").split(",").slice(1);
                        this.uuid = uuid;
                        this.route = route;
                        this.data = this.parsePacket(packetContent)
                        break;
                    case 7:
                        this.route = packetHeader.replace(/^\d+,\d+/gm, "");
                        this.progress = parseInt(packetHeader.replace(/^.*,|[a-zA-Z]/gm, ""));
                        break;
                }
                this.received_at = new Date();
            } catch (error) {
                throw error
            }
        }

        private parsePacket = (packetString: string) => {
            if (!packetString) {
                return null
            }
            const packetData = JSON.parse(packetString);
            if (/{"type":"Buffer","data":\[.*?\]/gm.test(packetString)) {
                const checkItemForBuffer = (item: Record<string, any> | Record<string, any>[], callback: Function) => {
                    if (!item) {
                        return
                    }
                    if (Array.isArray(item)) {
                        for (const arrayItem of item) {
                            checkItemForBuffer(arrayItem, callback)
                        }
                        return
                    }
                    if (typeof item !== "object") {
                        return
                    }
                    for (const key in item) {
                        if (item[key] && typeof item[key] === "object" && Object.keys(item[key]).length === 2 && item[key].type && item[key].type === "Buffer" && item[key].data) {
                            callback.apply(this, [item, key, item[key]]);
                        }
                        if (item[key] !== null && typeof (item[key]) == "object") {
                            checkItemForBuffer(item[key], callback);
                        }
                    }
                }
                for (const item of packetData) {
                    checkItemForBuffer(item, (object: Record<string, any>, key: string, value: any) => {
                        object[key] = new Uint8Array(value.data)
                    })
                }
            }
            return packetData;
        }
    }



    private SocketPacketOutgoing = class {
        type: 4;
        namespace: string | null;
        route: string | null;
        data: any;
        constructor(route: string | null, namespace: string | null, data: any) {
            this.type = 4;
            this.namespace = namespace;
            this.route = route;
            this.data = data;
        }
    };

    private TransferPacket = class {
        route: TransferPacket["route"];
        buffer_chunked: TransferPacket["buffer_chunked"];
        options: TransferPacket["options"];
        callback: TransferPacket["callback"];
        status: TransferPacket["status"];
        progress: TransferPacket["progress"];
        constructor(route: string, bufferChunked: TransferPacket["buffer_chunked"], options: TransferPacket["options"], callback?: TransferPacket["callback"]) {
            this.route = route;
            this.buffer_chunked = bufferChunked;
            this.options = options;
            // @ts-ignore
            this.callback = callback;
            this.status = "pending";
            this.progress = 0;
        }
    }

    private emitQueue: Map<UUID, EmitDataset> = new Map();
    private onQueue: Map<string, Map<UUID, Function>> = new Map();
    private listenQueue: Map<string, Map<UUID, Function>> = new Map();
    private callbackQueue: Map<UUID, Function> = new Map();
    private onAnyQueue: Map<string, Function> = new Map();
    private transferQueue: Map<string, Map<UUID, TransferPacket>> = new Map();

    private heartbeatIntervalId: NodeJS.Timeout | null = null;

    /** guards against opening multiple sockets when several reconnect triggers fire at once */
    private connecting: boolean = false;

    private webSocket: WebSocket | undefined = undefined;
    
    /**
     * the address of the socket with the page it is opened for
     */
    private getConnectionUrl = (): string => {
        const url = new URL(this.config.url);
        if (this.pageUuid) {
            url.searchParams.set("client_uuid", this.pageUuid);
        }
        url.searchParams.set("document", this.documentUuid);
        return url.toString();
    }

    /**
     * connects the client to the server
     */
    private connect = () => new Promise<void>((resolve, reject) => {
        try {
            this.connecting = true;
            // the handshake belongs to the previous socket, queued emits have to wait for the handshake of the new one
            this.config.handshake_complete = false;
            const previousWebSocket = this.webSocket;
            if (previousWebSocket && (previousWebSocket.readyState === WebSocket.CONNECTING || previousWebSocket.readyState === WebSocket.OPEN)) {
                previousWebSocket.close();
            }
            const webSocket = new WebSocket(this.getConnectionUrl());
            this.webSocket = webSocket;
            /**
             * a socket that has already been replaced by a newer connection must not touch the shared state anymore, 
             * otherwise a late event of the old socket (e.g. a "close" delivered after the page woke up again) would tear down the connection that replaced it
             */
            const isCurrent = () => this.webSocket === webSocket;

            webSocket.addEventListener("open", () => {
                resolve();
                if (!isCurrent()) {
                    // orphaned connection, do not leave it open on the server
                    return webSocket.close()
                }
                this.connecting = false;
                this.config.initialized = true;
                this.config.connected = true;
                this.registerEmit(3, null, {
                    namespace: this.config.namespace
                }, true, true);
                // clear a possibly still running interval of a previous
                // connection, so reconnects do not stack up heartbeats
                if (this.heartbeatIntervalId) {
                    clearInterval(this.heartbeatIntervalId);
                }
                this.heartbeatIntervalId = setInterval(this.sendHeartbeat, 50000)
            });

            webSocket.addEventListener("error", () => {
                if (isCurrent()) {
                    this.connecting = false;
                }
                reject()
            })

            webSocket.addEventListener("close", () => {
                if (isCurrent()) {
                    this.connecting = false;
                }
                reject()
            })

            webSocket.addEventListener("message", (event) => {
                if (!isCurrent()) {
                    return
                }
                const {
                    type: packetType,
                    route: packetRoute,
                    data: packetData,
                    uuid: callbackUuid,
                    progress: packetProgress
                } = new this.SocketPacketIncoming(event.data);

                // trigger the onAny client listener
                for (const callback of this.onAnyQueue.values()) {
                    setTimeout(function () {
                        if (packetData) {
                            callback(packetRoute, ...packetData)
                        } else {
                            callback(packetRoute)
                        }
                    }, 0);
                };
                // catch all incoming packets that are not events
                if (packetType !== 4) {
                    switch (packetType) {
                        // handshake
                        case 3:
                            this.config.handshake_complete = true;
                            this.config.client_uuid = packetData[0].client_uuid;
                            this.pageUuid = this.config.client_uuid;
                            for (const emitUuid of this.emitQueue.keys()) {
                                this.executeEmit(emitUuid)
                            }
                            try {
                                this.executeOn("connection", null)
                            } catch (error) { }
                            this.resumeTransfers();
                            return
                        // callback
                        case 5:
                            if (!callbackUuid) {
                                throw ""
                            }
                            const callback = this.callbackQueue.get(callbackUuid);
                            if (!callback) {
                                throw ""
                            }
                            callback(...packetData);
                            return
                        // transfer
                        case 7:
                            if (packetProgress === undefined || packetRoute === undefined) {
                                throw ""
                            }
                            for (const [transferUuid, transferDataset] of this.transferQueue.get(packetRoute)?.entries() ?? []) {
                                if (transferDataset.progress >= 100) {
                                    this.transferQueue.get(packetRoute)?.delete(transferUuid);
                                    continue
                                }
                                if (packetProgress < 100) {
                                    this.executeTransfer(packetRoute, transferUuid);
                                }
                            }
                            return
                        default:
                            return
                    }
                };
                try {
                    if (!packetRoute) {
                        throw ""
                    }
                    this.executeOn(packetRoute, packetData)
                } catch (error) { }
            });

            webSocket.addEventListener("close", (event) => {
                if (!isCurrent()) {
                    return
                }
                this.disconnect()
            });
        } catch (error) {
            this.connecting = false;
        }

    });

    private disconnect = () => {
        this.config.connected = false;
        this.config.handshake_complete = false;
        this.config.client_uuid = null;
        if (this.heartbeatIntervalId) {
            clearInterval(this.heartbeatIntervalId);
            this.heartbeatIntervalId = null;
        }
        this.socket.close();
    }

    private sendHeartbeat = () => {
        this.registerEmit(2, null, null, true, false)
    }

    private executeOn = (route: string, data: any) => {
        if (!this.onQueue.has(route)) {
            throw `no listeners for route ${route} registered`
        }
        const onRouteQueue = this.onQueue.get(route);
        if (!onRouteQueue) {
            throw ""
        }
        for (const onCallback of onRouteQueue.values()) {
            if (data) {
                onCallback(...data)
            } else {
                onCallback()
            }
        }
    }

    private registerEmit = (type: PacketTypeId, route: string | null, data: any | null, once?: boolean, force?: boolean, progress?: number) => {
        const emitUuid = crypto.randomUUID();
        this.emitQueue.set(
            emitUuid,
            {
                type: type,
                data: data ?? null,
                packet: new this.SocketPacketOutgoing(route, this.config.namespace, this.encodeData(data)),
                once: once ?? false,
                force: force ?? false,
                progress: progress
            }
        );
        // if the socket is currently connected, execute the emit immediately
        this.executeEmit(emitUuid);
        if (route && this.listenQueue.has(route)) {
            const listenRouteQueue = this.listenQueue.get(route);
            if (!listenRouteQueue) {
                throw ""
            }
            for (const onCallback of listenRouteQueue.values()) {
                if (data) {
                    onCallback(...data)
                } else {
                    onCallback()
                }
            }
        }
        return emitUuid
    }

    private get socket(): WebSocket {
        if (!this.webSocket) {
            throw new Error("WebSocket not initialized");
        }
        return this.webSocket;
    }

    private executeEmit = (emitUuid: UUID) => {
        const emitDataset = this.emitQueue.get(emitUuid);
        if (!emitDataset) {
            throw `no emit dataset with uuid ${emitUuid} found`
        }
        const {
            packet: emitPacket,
            type: packetType,
            once: emitOnce,
            force: emitForce
        } = emitDataset;
        if (!emitForce && this.config.handshake_complete === false) {
            return
        };
        if (this.webSocket?.readyState !== WebSocket.OPEN) {
            // handshake, disconnection and heartbeat packets only make sense for the current connection, so they are not kept for the next one
            // events stay queued and are sent once the next handshake completes
            if (emitForce || packetType === 2) {
                this.revokeEmit(emitUuid)
            }
            return
        }
        const packetEncoded = this.encodePacket(packetType, emitPacket);
        this.socket.send(packetEncoded);
        if (emitOnce) {
            this.revokeEmit(emitUuid)
        }
    }

    private encodePacket = (packetType: PacketTypeId, emitPacket?: any): string => {
        if (!packetType) {
            throw "no packet type provided"
        }
        let result = `${packetType}`;
        if (!emitPacket) {
            return result
        };
        switch (packetType) {
            case 7:
                result += `,${emitPacket.progress}`
                break;
        }
        if (emitPacket.route) {
            result += `${emitPacket.route}`
        }
        if (emitPacket.data) {
            result += `${JSON.stringify(emitPacket.data, function (key, value) {
                if (value instanceof ArrayBuffer) {
                    return {
                        type: "Buffer",
                        data: [...new Uint8Array(value)]
                    }
                }
                return value
            })}`;
        }
        return result
    }

    private revokeEmit = (emitUuid: UUID) => {
        this.emitQueue.delete(emitUuid);
    }

    private encodeData = (data: any) => {
        try {
            if (!data || data.length === 0) {
                return null
            }
            if (!Array.isArray(data)) {
                data = [data];
            }
            const dataEncoded = [];
            for (const item of data) {
                switch (typeof item) {
                    case "function":
                        const uuid = crypto.randomUUID();
                        this.callbackQueue.set(uuid, item.bind(uuid));
                        dataEncoded.push(`callback/${uuid}`);
                        break;
                    default:
                        dataEncoded.push(item)
                        break;
                };
            }
            return dataEncoded
        } catch (error) {
            throw error
        }
    }

    private registerOn = (uuid: UUID | null, route: string, callback: () => void) => {
        // the handshake already completed, so the callback is called right away, but it is still registered for reconnects
        if (route === "connection" && this.config.handshake_complete) {
            callback()
        }
        if (this.onQueue.has(route) === false) {
            this.onQueue.set(route, new Map())
        }
        const routeOnQueue = this.onQueue.get(route);
        if (!routeOnQueue) {
            throw ""
        }
        for (const callbackOriginal of routeOnQueue.values()) {
            if (callbackOriginal.toString() === callback.toString()) {
                return
            }
        }
        if (!uuid) {
            uuid = crypto.randomUUID();
        }
        routeOnQueue.set(uuid, callback);
        this.onQueue.set(route, routeOnQueue);
    }

    private registerListen = (uuid: UUID | null, route: string, callback: () => void) => {
        if (!this.listenQueue.has(route)) {
            this.listenQueue.set(route, new Map())
        }
        const routeListenQueue = this.listenQueue.get(route);
        if (!routeListenQueue) {
            throw ""
        }
        for (const callbackOriginal of routeListenQueue.values()) {
            if (callbackOriginal.toString() === callback.toString()) {
                return
            }
        }
        if (!uuid) {
            uuid = crypto.randomUUID();
        }
        routeListenQueue.set(uuid, callback);
        this.listenQueue.set(route, routeListenQueue);
    }

    private executeTransfer = (transferRoute: string, transferUuid: UUID, progressRequested?: number) => {
        if (this.config.handshake_complete === false) {
            return
        };
        const transferRouteQueue = this.transferQueue.get(transferRoute);
        if (!transferRouteQueue) {
            throw ""
        }
        const transferDataset = transferRouteQueue.get(transferUuid);
        if (!transferDataset) {
            throw ""
        }
        const {
            buffer_chunked: transferBufferChunked,
            route,
            options,
            progress
        } = transferDataset;
        if (transferBufferChunked.length !== 100) {
            throw "invalid buffer chunked package"
        };
        if (!progressRequested) {
            progressRequested = progress + 1;
        }
        const dataForEncoding = {
            route,
            data: [transferBufferChunked[progressRequested - 1]],
            progress: progressRequested
        };
        if (progressRequested === 100 && options) {
            dataForEncoding.data.push(options)
        };
        const packetEncoded = this.encodePacket(7, dataForEncoding);
        this.socket.send(packetEncoded);
        transferDataset.progress = progressRequested;
        // this.transferQueue.set(transferDataset);
        if (!transferDataset.callback) {
            return
        }
        transferDataset.callback({
            status: progressRequested < 100 ? "pending" : "done",
            progress: progressRequested
        })
    }

    /**
     * restarts all unfinished transfers after a (re)connection. a transfer that was started while the socket was not
     * connected - e.g. after iOS Safari suspended the page for the file picker - would otherwise never be sent, and one
     * interrupted by a reconnect can not be continued, since the receive listener of the new connection starts empty.
     * delayed by 1000 ms, so the `init` listeners re-registered on "connection" are bound on the server before the first chunk arrives
     */
    private resumeTransfers = () => {
        setTimeout(() => {
            if (!this.config.handshake_complete) {
                return
            }
            for (const [route, routeTransferQueue] of this.transferQueue.entries()) {
                for (const [transferUuid, transferDataset] of routeTransferQueue.entries()) {
                    if (transferDataset.progress >= 100) {
                        routeTransferQueue.delete(transferUuid);
                        continue
                    }
                    transferDataset.progress = 0;
                    this.executeTransfer(route, transferUuid, 1);
                }
            }
        }, 1000);
    }

    private registerTransfer = (uuid: UUID | null, route: string, buffer: ArrayBuffer, options: TransferPacket["options"], callback?: TransferPacket["callback"]) => {
        if (!this.transferQueue.has(route)) {
            this.transferQueue.set(route, new Map())
        };
        const routeTransferQueue = this.transferQueue.get(route);
        if (!routeTransferQueue) {
            throw ""
        }
        if (callback) {
            for (const callbackOriginal of routeTransferQueue.values()) {
                if (callbackOriginal.toString() === callback.toString()) {
                    return
                }
            }
        }
        if (!uuid) {
            uuid = crypto.randomUUID();
        }
        const chunkSize = buffer.byteLength / 100;
        const array = new Uint8Array(buffer)
        const tmpArray: number[][] = [];
        let iteration = 0;
        let index = 0;
        while (iteration < 100) {
            const chunk = Array.from(array.subarray(index, index + chunkSize));
            tmpArray.push(chunk)
            index = chunkSize * (iteration + 1)
            iteration++;
        }
        routeTransferQueue.set(uuid, new this.TransferPacket(route, tmpArray, options, callback));
        this.transferQueue.set(route, routeTransferQueue)
        this.executeTransfer(route, uuid, 1);
        return uuid;
    }
};