
import { WebSocketServer } from "ws";
import * as shared from "../../shared/index.js";
import { Readable } from "stream";

class Server {

    constructor(server) {

        this.webSocketServer = new WebSocketServer({
            server: server
        });

        this.clientRegistry = new Map();
        this.namespaceRegistry = new Map();
        this.onQueue = new Map();
        this.receiveQueue = new Map();
        this.onceRegistry = new Map();
        this.emitQueue = new Map();
        this.useQueue = new Map();
        this.roomRegistry = new Map();

        this.packetType = {
            0: "connection",
            1: "disconnection",
            2: "heartbeat",
            3: "handshake",
            4: "event",
            5: "callback",
            6: "error",
            7: "transfer"
        };

        this.packetErrorType = {
            0: "connection",
            1: "handshake",
            2: "namespace"
        }

        this.webSocketServer.on("headers", function(headers) {
            
        })

        this.webSocketServer.on("close", function() {

        });

        this.webSocketServer.on("error", function(error) {

        })

        this.webSocketServer.on("listening", function() {
            
        })

        this.webSocketServer.on("wsClientError", function(error) {

        })

        this.ClientSocket = class ClientSocket {
            constructor(webSocket, request, namespace, thisClass, clientUuid) {
                if (!clientUuid) {
                    clientUuid = shared.uuid.create();
                }
                this.handshake = {
                    headers: request.headers,
                    client_uuid: clientUuid
                };
                this.namespace = namespace ? namespace : null;
                webSocket.handshake = this.handshake;
                this.send = function(data) {
                    webSocket.send(data)
                };
                this.on = function(route, callback) {
                    thisClass.registerOn(this.handshake.client_uuid, null, this.namespace, route, callback)
                }.bind(this);
                this.join = thisClass.join.bind(thisClass);
                this.emit = function(route, data) {
                    thisClass.registerEmit(clientUuid, new thisClass.EventPacketOutgoing(route, data))
                }.bind(this);
                this.receive = function(route, callback, options) {
                    thisClass.registerReceive(clientUuid, null, this.namespace, route, callback, options)
                }.bind(this);
                this.off = function(route) {
                    thisClass.off(route, this.namespace)
                }.bind(this);
            }
        }

        this.webSocketServer.on("connection", function(webSocket, request) {
            // handshake
            const clientSocket = new this.ClientSocket(webSocket, request, null, this);
            const { 
                client_uuid: clientUuid 
            } = clientSocket.handshake;
            this.clientRegistry.set(clientUuid, new this.ClientRegistryDataset(clientSocket));

            /*
            webSocket.on("close", async function(code, reason) {
                await executeDisconnection();
            }.bind(this));
            */
           
            const executeDisconnection = async function() {
                const clientSocket = this.clientRegistry.get(clientUuid);
                if (!clientSocket) {
                    return
                }
                for (const [ emitUuid, emitDataset ] of this.emitQueue.entries()) {
                    if (emitDataset.client_uuid === clientUuid) {
                        this.emitQueue.delete(emitUuid)
                    }
                };
                for (const [ onRoute, onRouteQueue ] of this.onQueue.entries()) {
                    for (const [ onUuid, onDataset ] of onRouteQueue.entries()) {
                        if (onDataset.client_uuid === clientUuid) {
                            onRouteQueue.delete(onUuid)
                            if (!clientSocket.namespace) {
                                continue
                            }
                            const namespaceQueue = this.namespaceRegistry.get(clientSocket.namespace);
                            for (const namespaceOnUuid of namespaceQueue) {
                                if (namespaceOnUuid === onUuid) {
                                    namespaceQueue.delete(onUuid)
                                }
                            }
                            this.namespaceRegistry.set(clientSocket.namespace, namespaceQueue)
                        }
                    }
                    this.onQueue.set(onRoute, onRouteQueue)
                };
                for (const [ receiveRoute, receiveRouteQueue ] of this.receiveQueue.entries()) {
                    for (const [ receiveUuid, receiveDataset ] of receiveRouteQueue.entries()) {
                        if (receiveDataset.client_uuid === clientUuid) {
                            receiveRouteQueue.delete(receiveUuid);
                        }
                    }
                    if (receiveRouteQueue.size === 0) {
                        this.receiveQueue.delete(receiveRoute)
                    }
                }
                try {
                    await this.executeEvent("disconnection", null, [clientSocket.webSocket], clientUuid);
                } catch(error) {}
                this.clientRegistry.delete(clientUuid);
            }.bind(this)

            webSocket.on("message", async function(emitData) {
                try {
                    // decode the socket packet from the client side
                    const packet = new this.SocketPacketIncoming(emitData);
                    const { 
                        type: packetType,
                        route: packetRoute, 
                        data: packetData
                    } = packet;
                    // check if the route is not an event
                    if (packetType !== 4) {
                        switch (packetType) {
                            // connection
                            case 0:
                                break;
                            // disconnection
                            case 1:
                                await executeDisconnection();
                                break;
                            // heartbeat
                            case 2:
                                this.registerEmit(clientUuid, new this.HeartbeatPacket(), true);
                                break;
                            // handshake
                            case 3:
                                const { 
                                    webSocket: webSocketBeforeHandshake 
                                } = this.clientRegistry.get(clientUuid);
                                this.clientRegistry.set(clientUuid, new this.ClientRegistryDataset(webSocketBeforeHandshake, true, packetData[0].namespace));
                                const { 
                                    webSocket: clientSocket 
                                } = this.clientRegistry.get(clientUuid);
                                try {
                                    await this.executeEvent("connection", null, [clientSocket], null);
                                    await this.executeEvent("connection", packetData[0].namespace, [clientSocket], null);
                                } catch(error) {}
                                this.registerEmit(clientUuid, new this.HandshakePacket(clientUuid), true);
                                break;
                            // transfer
                            case 7:
                                if (!packetData) {
                                    throw "receive packet missing data chunk"
                                }
                                if (!this.receiveQueue.has(packetRoute)) {
                                    throw new this.SocketStatus(6, "no_receive_listener")
                                }
                                const receiveRouteQueue = this.receiveQueue.get(packetRoute);
                                for (const [receiveUuid, receiveDataset] of receiveRouteQueue.entries()) {
                                    switch (packet.progress) {
                                        case 0:
                                            receiveDataset.status = "in_progress";
                                            break;
                                        case 100:
                                            receiveDataset.status = "done";
                                            break;
                                    }
                                    receiveDataset.progress = packet.progress;
                                    const [ packetDataBuffer, packetDataOptions ] = packetData;
                                    receiveDataset.buffer.push(Buffer.from(packetDataBuffer.flat()))
                                    if (receiveDataset.status === "done") {
                                        receiveDataset.buffer.push(null)
                                    }
                                    receiveRouteQueue.set(receiveUuid, receiveDataset);
                                    this.receiveQueue.set(packetRoute, receiveRouteQueue);
                                    let result = null;
                                    if (receiveDataset.status === "done") {
                                        switch (receiveDataset.options?.ouput) {
                                            case "stream":
                                                result = receiveDataset.buffer;
                                                break;
                                            case "buffer":
                                            default:
                                                const bufferChunks = [];
                                                for await (const chunk of receiveDataset.buffer) {
                                                    bufferChunks.push(chunk)
                                                }
                                                result = Buffer.concat(bufferChunks)
                                                break;
                                        }
                                    }
                                    receiveDataset.callback(
                                        {
                                            status: receiveDataset.status,
                                            progress: receiveDataset.progress
                                        }, 
                                        result,
                                        packetDataOptions ?? null
                                    )
                                }
                                this.registerEmit(clientUuid, new this.ReceiveProgressPacket(packetRoute, packet.progress), true);
                                break;
                            default:
                                return
                        };
                        return
                    };
                    if (!this.clientRegistry.has(clientUuid)) {
                        throw new this.SocketStatus(6, "client_not_found")
                    }
                    const { 
                        webSocket: clientSocket 
                    } = this.clientRegistry.get(clientUuid);
                    const { 
                        handshake_complete: handshakeComplete
                    } = this.clientRegistry.get(clientUuid);
                    if (!handshakeComplete) {
                        throw new this.SocketStatus(6, "handshake_incomplete")
                    }
                    // check if there is a listener on the requested namespace
                    if (this.namespaceRegistry.has(clientSocket.namespace) === false) {
                        throw new this.SocketStatus(6, "no_namespace")
                    }
                    // check if namespaces where registerted and get them, if so
                    const namespaceQueue = clientSocket.namespace ? this.namespaceRegistry.get(clientSocket.namespace) : null;

                    processUse.bind(this)()

                    async function processUse() {
                        if (this.useQueue.size === 0) {
                            try {
                                await this.executeEvent(packetRoute, clientSocket.namespace, packetData, clientUuid);
                            } catch(error) {}
                            return;
                        };
                        const useQueueRequest = new Set();
                        for (const [useUuid, useCallback] of this.useQueue.entries()) {
                            // evaluate, wether the use is restricted to a namespace
                            let useIsNamespaceDependent = false;
                            for (const namespaceQueue of this.namespaceRegistry.values()) {
                                if (namespaceQueue.has(useUuid)) {
                                    useIsNamespaceDependent = true;
                                    break;
                                }
                            }
                            // if the use is restricted to a namespace, but does not match the requested one, continue with the next use
                            if (clientSocket.namespace && useIsNamespaceDependent && !namespaceQueue.has(useUuid)) {
                                continue
                            }
                            useQueueRequest.add(useCallback);
                        };
                        let iteration = 0;
                        processUseCallback.bind(this)(iteration);
                        async function processUseCallback(iteration) {
                            let index = 0;
                            for (const useCallback of useQueueRequest) {
                                if (index !== iteration) {
                                    index++;
                                    continue
                                }
                                // if the use is valid for the current request, execute it
                                const next = function() {
                                    if (iteration === useQueueRequest.size - 1) {
                                        return
                                    }
                                    iteration++;
                                    processUseCallback.bind(this)(iteration)
                                }.bind(this)
                                // check if async
                                useCallback.constructor.name === "AsyncFunction" ? await useCallback(clientSocket, next) : useCallback(clientSocket, next);
                                break;
                            }
                            if (index === iteration) {
                                try {
                                    await this.executeEvent(packetRoute, clientSocket.namespace, packetData, clientUuid)
                                } catch(error) {}
                            }
                        }
                    }

                } catch(error) {
                    console.trace(error)
                    this.registerEmit(webSocket.handshake.client_uuid, new this.ErrorPacket(error.type, error.status), true);
                }
            }.bind(this));

            webSocket.on("error", function(error) {
                
            });

        }.bind(this));

        this.SocketStatus = class SocketStatus {
            constructor(type, statusIdentifier) {
                try {
                    this.type = type;
                    this.identifier = statusIdentifier;
                } catch(error) {
                    throw error
                }
            }
        }
        
        this.SocketPacketIncoming = class SocketPacketIncoming {
            constructor(string) {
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
                    const packetContent = packetHeader !== string ? string.replace(regexPacketHeader, "") : null;
                    this.type = parseInt(packetHeader.match(regexType)[0]);
                    switch (this.type) {
                        case 3:
                            this.data = JSON.parse(packetContent);
                            break;
                        case 4:
                            this.route = packetHeader.replace(regexType, "");
                            this.data = parsePacket(packetContent);

                            function parsePacket(packetString) {
                                if (!packetString) {
                                    return null
                                }
                                const packetData = JSON.parse(packetString);
                                if (/{"type":"Buffer","data":\[.*?\]/gm.test(packetString)) {
                                    for (const item of packetData) {
                                        checkItemForBuffer(item, function (object, key, value) {
                                            object[key] = Buffer.from(new Uint8Array(value.data))
                                        })
                                    }
                                    function checkItemForBuffer(item, callback) {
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
                                }
                                return packetData;
                            }
                            break;
                        case 7:
                            this.route = packetHeader.replace(/^\d+,\d+/gm, "");
                            this.progress = parseInt(packetHeader.replace(/^.*,|[a-zA-Z]/gm, ""));
                            this.data = packetContent ? JSON.parse(packetContent) : null;
                            break;
                    }
                    this.received_at = new Date();
                } catch(error) {
                    throw error
                }
            }
        };

        this.HandshakePacket = class HandshakePacket {
            constructor(clientUuid) {
                this.type = 3;
                this.data = {
                    client_uuid: clientUuid
                }
            }
        };

        this.ReceiveProgressPacket = class ReceiveProgressPacket {
            constructor(route, progress) {
                this.type = 7;
                this.route = route;
                this.progress = progress;
                this.received = true;
            }
        }

        this.HeartbeatPacket = class HeartbeatPacket {
            constructor() {
                this.type = 2;
            }
        }

        this.ErrorPacket = class ErrorPacket {
            constructor(errorType, statusIdentifier, data) {
                this.type = 6;
                this.data = {
                    type: errorType,
                    message: statusIdentifier
                };
            }
        }

        this.CallbackPacket = class CallbackPacket {
            constructor(callbackUuid, callbackData) {
                this.type = 5;
                this.uuid = callbackUuid;
                this.data = callbackData;
            }
        }

        this.EventPacketOutgoing = class EventPacketOutgoing {
            constructor(route, data) {
                try {
                    this.type = 4;
                    this.route = route;
                    this.data = data;
                } catch(error) {
                    throw error
                }
            }
        };

        this.ClientRegistryDataset = class ClientRegistryDataset {
            constructor(webSocket, handshakeComplete, namespace) {
                if (!namespace) {
                    namespace = null;
                }
                webSocket.namespace = namespace;
                this.webSocket = webSocket;
                this.namespace = namespace;
                this.handshake_complete = handshakeComplete ? handshakeComplete : false;
                this.issued_at = new Date();
            }
        }

        this.OnQueueDataset = class OnQueueDataset {
            constructor(clientUuid, callback) {
                this.client_uuid = clientUuid;
                this.callback = callback;
            }
        }

        this.EmitQueueDataset = class EmitQueueDataset {
            constructor(clientUuid, packet, once) {
                this.client_uuid = clientUuid;
                this.packet = packet ? packet : [];
                if (once) {
                    this.once = once;
                }
            }
        }

        this.ReceiveQueueDataset = class ReceiveQueueDataset {
            constructor(clientUuid, callback, options) {
                this.client_uuid = clientUuid;
                this.callback = callback;
                this.buffer = new Readable();
                this.status = "pending";
                this.progress = 0;
                this.options = options;

                this.buffer._read = function(size) {}
            }
        }

        this.processCallbackArguments = function(data, clientUuid) {
            if (data === null) {
                return []
            }
            const regexCallback = /^callback\//gm;
            const dataProcessed = [];
            for (const item of data) {
                if (clientUuid && regexCallback.test(item)) {
                    dataProcessed.push(function(...data) {
                        this.emitCallback(clientUuid, item.replace(regexCallback, ""), data)
                    }.bind(this))
                } else {
                    dataProcessed.push(item)
                }
            }
            return dataProcessed
        }

    }

    getWebSocketByClient(clientUuid) {
        try {
            if (!this.clientRegistry.has(clientUuid)) {
                throw "webSocket not found"
            }
            const { webSocket } = this.clientRegistry.get(clientUuid);
            return webSocket
        } catch(error) {
            throw error
        }
    }

    emitCallback(clientUuid, callbackUuid, data) {
        try {
            this.registerEmit(clientUuid, new this.CallbackPacket(callbackUuid, data));
        } catch(error) {
            throw error
        }
    }

    executeEmit(emitUuid) {
        try {
            if (this.emitQueue.has(emitUuid) === false) {
                throw `socket emit package with uuid ${emitUuid} not found`
            }
            const { 
                client_uuid: clientUuid, 
                packet,
                once
            } = this.emitQueue.get(emitUuid);
            const webSocket = this.getWebSocketByClient(clientUuid);
            const packetEncoded = this.encodePacket(packet);
            webSocket.send(packetEncoded);
            if (once) {
                this.emitQueue.delete(emitUuid)
            }
        } catch(error) {
            throw error
        }
    }

    encodePacket(packet) {
        let { type, data } = packet;
        if (!type) {
            throw "no packet type provided"
        }
        let result = `${type}`;
        switch (type) {
            case 4:
                result += `,${packet.route}`;
                break;
            case 5:
                result += `,${packet.uuid}`
                break;
            case 7:
                result += `,${packet.progress}${packet.route}`;
                break;
        }
        if (!data) {
            return result
        }
        if (Array.isArray(data) === false) {
            data = [data]
        }
        const dataStringified = JSON.stringify(data);
        result += `${dataStringified}`;
        return result
    }

    emit(route, ...data) {
        this.executeEmit(route, data)
    }

    registerEmit(clientUuid, packet, once) {
        try {
            const emitUuid = shared.uuid.create();
            this.emitQueue.set(emitUuid, new this.EmitQueueDataset(clientUuid, packet, once));
            this.executeEmit(emitUuid);
            return emitUuid
        } catch(error) {
            throw error
        }
    }

    of(namespace) {
        if (this.namespaceRegistry.has(namespace) === false) {
            this.namespaceRegistry.set(namespace, new Set());
        }
        return {
            on: this.on.bind(this, namespace),
            once: this.once.bind(this, namespace),
            use: this.use.bind(this, namespace),
            off: this.off.bind(this, namespace)
        }
    }

    on(route, callback) {
        let namespace = null;
        if (arguments.length > 2) {
            namespace = arguments[0];
            route = arguments[arguments.length - 2];
            callback = arguments[arguments.length - 1];
        };
        this.registerOn(null, null, namespace, route, callback);
    }

    registerOn(clientUuid, uuid, namespace, route, callback) {
        if (!this.onQueue.has(route)) {
            this.onQueue.set(route, new Map());
        };
        const routeQueue = this.onQueue.get(route);
        for (const { callback: callbackOriginal, client_uuid: clientUuidOriginal } of routeQueue.values()) {
            if (clientUuid === clientUuidOriginal && callbackOriginal.toString() === callback.toString()) {
                return
            }
        }
        if (!uuid) {
            uuid = shared.uuid.create()
        }
        routeQueue.set(uuid, new this.OnQueueDataset(clientUuid, callback));
        this.onQueue.set(route, routeQueue);
        if (namespace) {
            const namespaceQueue = this.namespaceRegistry.get(namespace);
            namespaceQueue.add(uuid)
        }
    }

    once(route, callback) {
        let namespace = null;
        if (arguments.length > 2) {
            namespace = arguments[0];
            route = arguments[arguments.length - 2];
            callback = arguments[arguments.length - 1];
        };
        const uuid = shared.uuid.create();
        this.onceRegistry.set(uuid, false);
        this.registerOn(null, uuid, namespace, route, callback);
    }

    off(route) {
        let namespace = null;
        if (arguments.length > 1) {
            namespace = arguments[0];
            route = arguments[arguments.length - 1];
        };
        if (this.onQueue.has(route) === false) {
            return
        };
        const routeQueue = this.onQueue.get(route);
        if (namespace) {
            const namespaceQueue = this.namespaceRegistry.get(namespace);
            for (const listener of namespaceQueue) {
                routeQueue.delete(listener)
                namespaceQueue.delete(listener)
            };
            // overwrite
            this.namespaceRegistry.set(namespace, namespaceQueue)
            this.onQueue.set(route, routeQueue);
        }
        if (this.onQueue.get(route).size === 0) {
            this.onQueue.delete(route);
        }
    }

    use(callback) {
        let namespace = null;
        if (arguments.length > 1) {
            namespace = arguments[0];
            callback = arguments[1];
        }
        const uuid = shared.uuid.create();
        this.useQueue.set(uuid, callback);
        if (namespace) {
            const namespaceQueue = this.namespaceRegistry.get(namespace);
            namespaceQueue.add(uuid);
        }
    }

    to(clientUuid, route, data) {
        let namespace = null;
        if (arguments.length > 3) {
            namespace = arguments[0];
            route = arguments[arguments.length - 3];
            callback = arguments[arguments.length - 1];
        };

    }

    join(room) {
        let namespace = null;
        if (arguments.length > 1) {
            namespace = arguments[0];
            room = arguments[1];
        }
    }

    receive(route, callback, options) {
        let namespace = null;
        if (arguments.length > 2) {
            namespace = arguments[0];
            route = arguments[arguments.length - 2];
            callback = arguments[arguments.length -1];
        }
        this.registerReceive(null, null, namespace, route, callback, options);
    }

    registerReceive(clientUuid, uuid, namespace, route, callback, options) {
        if (!this.receiveQueue.has(route)) {
            this.receiveQueue.set(route, new Map())
        };
        const routeReceiveQueue = this.receiveQueue.get(route);
        for (const { callback: callbackOriginal, client_uuid: clientUuidOriginal } of routeReceiveQueue.values()) {
            if (clientUuid === clientUuidOriginal && callbackOriginal.toString() === callback.toString()) {
                return
            }
        };
        if (!uuid) {
            uuid = shared.uuid.create()
        }
        routeReceiveQueue.set(uuid, new this.ReceiveQueueDataset(clientUuid, callback, options));
        this.receiveQueue.set(route, routeReceiveQueue);
        if (namespace) {
            const namespaceQueue = this.namespaceRegistry.get(namespace);
            namespaceQueue.add(uuid)
        }
    }

    async executeEvent(route, packetNamespace, data, clientUuid) {
        // check, if there is a server-side listener for this route
        // if not, inform the client
        if (!this.onQueue.has(route)) {
            throw new this.SocketStatus(6, "no_listener_for_route");
        };
        // check if namespaces where registerted and get them, if so
        const namespaceQueue = packetNamespace ? this.namespaceRegistry.get(packetNamespace) : null;
        // process and prepare the arguments for the server-side "on" listener
        const callbackArguments = this.processCallbackArguments(data, clientUuid);
        // get all listeners for this route
        const routeOnQueue = this.onQueue.get(route);
        if (routeOnQueue.size === 0) {
            throw new this.SocketStatus(6, "no_listener")
        }
        // iterate over all listeners for this route
        for (const [ onUuid, onDataset ] of routeOnQueue.entries()) {
            // if namespaces are used, check if the route listener uuid is part of the namespace, the request originates from
            if (packetNamespace && !namespaceQueue.has(onUuid)) {
                continue
            }
            if (clientUuid && clientUuid !== onDataset.client_uuid) {
                continue
            }
            if (this.onceRegistry.has(onUuid)) {
                const executed = this.onceRegistry.get(onUuid);
                if (executed) {
                    continue
                }
                this.onceRegistry.set(onUuid, true);
            }
            // execute the route listener, if eligible
            onDataset.callback.constructor.name === "AsyncFunction" ? await onDataset.callback(...callbackArguments) : onDataset.callback(...callbackArguments);
        };
    };
}

export { Server }