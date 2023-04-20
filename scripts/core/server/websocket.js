
import { WebSocketServer } from "ws";
import * as shared from "../../shared/index.js";

class Server {
    constructor(server) {

        this.webSocketServer = new WebSocketServer({
            server: server
        });

        this.clientRegistry = new Map();
        this.namespaceRegistry = new Map();
        this.onQueue = new Map();
        this.onceRegistry = new Map();
        this.emitQueue = new Map();
        this.useQueue = new Map();
        this.roomRegistry = new Map();

        this.webSocketServer.on("headers", function(headers) {
            
        })

        this.webSocketServer.on("close", function() {
            console.log("WSS CONNECTION CLOSED")
        });

        this.webSocketServer.on("error", function(error) {
            console.log("WSS ERROR")
            console.log(error)
        })

        this.webSocketServer.on("listening", function() {
            console.log("WSS litening")
        })

        this.webSocketServer.on("wsClientError", function(error) {
            console.log("WSS WSCLIENTERROR")
            console.log(error)
        })

        this.ClientSocket = class ClientSocket {
            constructor(websocket, request, namespace, thisClass) {
                const clientUuid = shared.uuid.create();
                this.server = websocket.server;
                this.handshake = {
                    headers: request.headers,
                    client_uuid: clientUuid
                };
                this.namespace = namespace ? namespace : null;
                websocket.handshake = this.handshake;
                this.send = function(data) {
                    websocket.send(data)
                };
                this.on = function(route, callback) {
                    thisClass.on(this.namespace, route, callback)
                }.bind(this);
                this.join = thisClass.join.bind(thisClass);
                this.emit = function(route, data) {
                    thisClass.registerEmit(null, clientUuid, new thisClass.SocketPacketOutgoing(null, route, data))
                }.bind(this)
            }
        }

        this.webSocketServer.on("connection", function(webSocket, request) {
            console.log("wss connection established");
            // handshake
            const clientSocket = new this.ClientSocket(webSocket, request, null, this);
            const { client_uuid: clientUuid } = clientSocket.handshake;
            this.clientRegistry.set(clientUuid, new this.ClientRegistryDataset(clientSocket));
            const emitUuid = shared.uuid.create();
            this.registerEmit(
                emitUuid, 
                clientUuid, 
                new this.SocketPacketOutgoing(emitUuid, "_handshake", {
                    client_uuid: clientUuid
                })
            );

            webSocket.on("upgrade", function() {
                console.log("WEBSOCKET UPGRADE")
            })

            webSocket.on("close", function(code, reason) {
                console.log(`unregistering socket client with uuid ${clientUuid}`)
                this.executeEvent("disconnection", null, null, clientUuid)
                this.clientRegistry.delete(clientUuid);
            }.bind(this));

            webSocket.on("message", async function(emitData) {
                try {
                    // decode the socket packet from the client side
                    const packet = new this.SocketPacketIncoming(emitData);
                    console.log(packet)
                    const { 
                        uuid: packetUuid, 
                        namespace: packetNamespace, 
                        route: packetRoute, 
                        data: packetData 
                    } = packet;
                    // check if the route is internal
                    if (/^_/gm.test(packetRoute)) {
                        switch (packetRoute) {
                            case "_handshake":
                                const { webSocket } = this.clientRegistry.get(clientUuid);
                                this.clientRegistry.set(clientUuid, new this.ClientRegistryDataset(webSocket, true, packetNamespace));
                                console.log(this.clientRegistry)
                                this.executeEvent("connection", packetNamespace, [clientSocket], clientUuid)
                                break;
                        };
                        return
                    };
                    const { handshake_complete: handshakeComplete } = this.clientRegistry.get(clientUuid);
                    if (!handshakeComplete) {
                        throw new this.SocketStatus("handshake_incomplete", packetUuid)
                    }
                    // check if there is a listener on the requested namespace
                    if (this.namespaceRegistry.has(packetNamespace) === false) {
                        throw new this.SocketStatus("no_namespace", packet)
                    }
                    // check if namespaces where registerted and get them, if so
                    const namespaceQueue = packetNamespace ? this.namespaceRegistry.get(packetNamespace) : null;

                    processUse.bind(this)()

                    function processUse() {
                        if (this.useQueue.size === 0) {
                            this.executeEvent(packetRoute, packetNamespace, packetData, clientUuid);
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
                            if (packetNamespace && useIsNamespaceDependent && !namespaceQueue.has(useUuid)) {
                                continue
                            }
                            useQueueRequest.add(useCallback);
                        };
                        let iteration = 0;
                        processUseCallback.bind(this)(iteration);
                        async function processUseCallback(iteration) {
                            console.log(`iteration ${iteration}`)
                            let index = 0;
                            // console.log(`start of processUse, iteration: ${iteration}`)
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
                            console.log(index, iteration)
                            if (index === iteration) {
                                console.log("ITERATION PROCESSED")
                                this.executeEvent(packetRoute, packetNamespace, packetData, clientUuid)
                            }
                        }
                    }

                } catch(error) {
                    console.log(error)
                    this.registerEmit(
                        null,
                        webSocket.handshake.client_uuid,
                        new this.SocketPacketOutgoing(null, error.identifier, error)
                    )
                }
            }.bind(this));

        }.bind(this));

        this.SocketStatus = class SocketStatus {
            constructor(statusIdentifier, requestPacket) {
                try {
                    this.identifier = "_" + statusIdentifier;
                    this.status = "error";
                    switch (statusIdentifier) {
                        case "nolistener":
                            this.request_packet_uuid = requestPacket.uuid;
                            this.request_route = requestPacket.route;
                            this.request_received_at = requestPacket.received_at;
                            break;
                    }
                } catch(error) {
                    throw error
                }
            }
        }
        
        this.SocketPacketIncoming = class SocketPacketIncoming {
            constructor(string) {
                try {
                    const packetDecoded = JSON.parse(string);
                    this.uuid = packetDecoded.uuid;
                    this.namespace = packetDecoded.namespace ? packetDecoded.namespace : null;
                    this.route = packetDecoded.route;
                    this.data = packetDecoded.data ? JSON.parse(packetDecoded.data) : null;
                    this.received_at = new Date();
                } catch(error) {
                    throw error
                }
            }
        };

        this.SocketPacketOutgoing = class SocketPacketOutgoing {
            constructor(packetUuid, route, data) {
                try {
                    if (!packetUuid) {
                        packetUuid = shared.uuid.create();
                    }
                    this.uuid = packetUuid;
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
                this.namespace = namespace ? namespace : null;
                this.handshake_complete = handshakeComplete ? handshakeComplete : false;
                this.issued_at = new Date();
            }
        }

        this.EmitQueueDataset = class EmitQueueDataset {
            constructor(clientUuid, packet) {
                this.client_uuid = clientUuid;
                this.packet = packet;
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
            if (this.clientRegistry.has(clientUuid) === false) {
                throw "websocket not found"
            }
            const { webSocket } = this.clientRegistry.get(clientUuid);
            return webSocket
        } catch(error) {
            throw error
        }
    }

    emitCallback(clientUuid, callbackUuid, data) {
        try {
            this.registerEmit(null, clientUuid, new this.SocketPacketOutgoing(null, "_callback", {
                uuid: callbackUuid,
                data: data
            }));
        } catch(error) {
            throw error
        }
    }

    executeEmit(emitUuid) {
        try {
            if (this.emitQueue.has(emitUuid) === false) {
                throw `socket emit package with uuid ${emitUuid} not found`
            }
            const { client_uuid: clientUuid, packet } = this.emitQueue.get(emitUuid);
            const webSocket = this.getWebSocketByClient(clientUuid);
            webSocket.send(JSON.stringify(packet));
        } catch(error) {
            throw error
        }
    }

    emit(route, ...data) {
        this.executeEmit(route, data)
    }

    registerEmit(emitUuid, clientUuid, packet) {
        try {
            if (!emitUuid) {
                emitUuid = shared.uuid.create();
            }
            this.emitQueue.set(emitUuid, new this.EmitQueueDataset(clientUuid, packet));
            this.executeEmit(emitUuid);
        } catch(error) {
            throw error
        }
    }

    of(namespace) {
        console.log(this.namespaceRegistry)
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
        this.registerOn(null, namespace, route, callback);
    }

    registerOn(uuid, namespace, route, callback) {
        if (this.onQueue.has(route) === false) {
            this.onQueue.set(route, new Map());
        };
        const routeQueue = this.onQueue.get(route);
        for (const callbackOriginal of routeQueue.values()) {
            if (callbackOriginal.toString() === callback.toString()) {
                return
            }
        }
        console.log(`registering on callback for route ${route} and namespace ${namespace}`)
        if (!uuid) {
            uuid = shared.uuid.create()
        }
        routeQueue.set(uuid, callback);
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
        this.registerOn(uuid, namespace, route, callback);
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
        console.log(`SOCKET JOIN ROOM ${room}`)
        let namespace = null;
        if (arguments.length > 1) {
            namespace = arguments[0];
            room = arguments[1];
        }
    }

    async executeEvent(route, packetNamespace, data, clientUuid) {
        console.log("EXECUTE EVENT")
        // check, if there is a server-side listener for this route
        // if not, inform the client
        if (this.onQueue.has(route) === false) {
            throw new this.SocketStatus("nolistener", packet);
        };
        // check if namespaces where registerted and get them, if so
        const namespaceQueue = packetNamespace ? this.namespaceRegistry.get(packetNamespace) : null;
        // process and prepare the arguments for the server-side "on" listener
        const callbackArguments = this.processCallbackArguments(data, clientUuid);
        // get all listeners for this route
        const routeOnQueue = this.onQueue.get(route);
        // iterate over all listeners for this route
        for (const [ onUuid, onCallback ] of routeOnQueue.entries()) {
            // if namespaces are used, check if the route listener uuid is part of the namespace, the request originates from
            if (packetNamespace && !namespaceQueue.has(onUuid)) {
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
            onCallback.constructor.name === "AsyncFunction" ? await onCallback(...callbackArguments) : onCallback(...callbackArguments);
        };
    };
}

export { Server }