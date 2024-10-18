/*
*
*
*
*
*/

class SocketClient {
    constructor(namespace, options) {

        this.config = {
            url: `wss://${window.location.hostname}`,
            connected: false,
            initialized: false,
            handshake_complete: false,
            client_uuid: null,
            namespace: namespace ? namespace : null
        };

        this.heartbeatIntervalId = null;

        this.emitQueue = new Map();
        this.onQueue = new Map();
        this.listenQueue = new Map();
        this.callbackQueue = new Map();
        this.onAnyQueue = new Map();
        this.transferQueue = new Map();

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

        window.addEventListener("beforeunload", function () {
            this.registerEmit(1, null, null, true, true)
        }.bind(this))

        this.SocketPacketOutgoing = class SocketPacketOutgoing {
            constructor(route, data) {
                this.type = 4;
                this.namespace = namespace;
                this.route = route;
                this.data = data;
            }
        };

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
                    const packetContent = string.replace(regexPacketHeader, "");
                    this.type = parseInt(packetHeader.match(regexType)[0]);
                    switch (this.type) {
                        case 3:
                            this.data = this.parsePacket(packetContent)
                            break;
                        case 4:
                            this.route = packetHeader.replace(regexType, "").replace(/^,/gm, "");
                            this.data = this.parsePacket(packetContent)
                            break;
                        case 5:
                            this.uuid = packetHeader.replace(regexType, "").replace(/^,/gm, "");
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

            parsePacket(packetString) {
                if (!packetString) {
                    return null
                }
                const packetData = JSON.parse(packetString);
                if (/{"type":"Buffer","data":\[.*?\]/gm.test(packetString)) {
                    for (const item of packetData) {
                        checkItemForBuffer(item, function (object, key, value) {
                            object[key] = new Uint8Array(value.data)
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
        }

        this.TransferPacket = class TransferPacket {
            constructor(route, bufferChunked, options, callback) {
                this.route = route;
                this.buffer_chunked = bufferChunked;
                this.options = options;
                this.callback = callback;
                this.status = "pending";
                this.progress = 0;
            }
        }

        this.connect();
    }

    async reconnect() {
        await this.connect.bind(this)();
        return true
    }

    connect() {
        return new Promise(function(resolve, reject) {
            try {
                this.webSocket = new WebSocket(this.config.url);
                this.webSocket.addEventListener("open", function (event) {
                    resolve();
                    this.config.initialized = true;
                    this.config.connected = true;
                    this.registerEmit(3, null, {
                        namespace: this.config.namespace
                    }, true, true);
                    this.heartbeatIntervalId = setInterval(this.sendHeartbeat.bind(this), 50000)
                }.bind(this));

                this.webSocket.addEventListener("error", function() {
                    reject()
                })

                this.webSocket.addEventListener("close", function() {
                    reject()
                })
    
                this.webSocket.addEventListener("message", function (event) {
                    const {
                        type: packetType,
                        route: packetRoute,
                        data: packetData,
                        uuid: callbackUuid,
                        progress: packetProgress
                    } = new this.SocketPacketIncoming(event.data);
    
                    // trigger the onAny client listener
                    for (const callback of this.onAnyQueue.values()) {
                        setTimeout(function() {
                            if (packetData) {
                                callback(...packetData)
                            } else {
                                callback()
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
                                for (const emitUuid of this.emitQueue.keys()) {
                                    this.executeEmit(emitUuid)
                                }
                                try {
                                    this.executeOn("connection", null)
                                } catch (error) { }
                                return
                            // callback
                            case 5:
                                const callback = this.callbackQueue.get(callbackUuid);
                                callback(...packetData);
                                return
                            // transfer
                            case 7:
                                if (packetProgress < 100) {
                                    for (const transferUuid of this.transferQueue.get(packetRoute).keys()) {
                                        this.executeTransfer(packetRoute, transferUuid);
                                    }
                                }
                                return
                            default:
                                return
                        }
                    };
                    try {
                        this.executeOn(packetRoute, packetData)
                    } catch (error) {}
                }.bind(this));
    
                this.webSocket.addEventListener("close", function (event) {
                    this.disconnect.bind(this)()
                }.bind(this));
            } catch (error) {}
        }.bind(this))
    }

    disconnect() {
        this.config.connected = false;
        this.config.handshake_complete = false;
        this.config.client_uuid = null;
        this.webSocket.close();
    }

    sendHeartbeat() {
        this.registerEmit(2, null, null)
    }

    executeOn(route, data) {
        if (!this.onQueue.has(route)) {
            throw `no listeners for route ${route} registered`
        }
        const onRouteQueue = this.onQueue.get(route);
        for (const onCallback of onRouteQueue.values()) {
            if (data) {
                onCallback(...data)
            } else {
                onCallback()
            }
        }
    }

    registerEmit(type, route, data, once, force, progress) {
        const emitUuid = crypto.randomUUID();
        this.emitQueue.set(
            emitUuid,
            {
                type: type,
                data: data ?? null,
                packet: new this.SocketPacketOutgoing(route, this.encodeData(data)),
                once: once ?? false,
                force: force ?? false,
                progress: progress
            }
        );
        // if the socket is currently connected, execute the emit immediately
        this.executeEmit(emitUuid);
        if (this.listenQueue.has(route)) {
            const listenRouteQueue = this.listenQueue.get(route);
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

    executeEmit(emitUuid) {
        const {
            packet: emitPacket,
            type: packetType,
            once: emitOnce,
            force: emitForce
        } = this.emitQueue.get(emitUuid);
        if (!emitForce && this.config.handshake_complete === false) {
            return
        };
        const packetEncoded = this.encodePacket(packetType, emitPacket);
        this.webSocket.send(packetEncoded);
        if (emitOnce) {
            this.revokeEmit(emitUuid)
        }
    }

    encodePacket(packetType, emitPacket) {
        if (!packetType) {
            throw "no packet type provided"
        }
        let result = `${packetType}`;
        if (!emitPacket) {
            return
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
            result += `${JSON.stringify(emitPacket.data, function(key, value) {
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

    revokeEmit(emitUuid) {
        this.emitQueue.delete(emitUuid);
    }

    async emit(route, ...data) {
        if (this.config.initialized && !this.config.connected) {
            await this.reconnect()
        }
        this.registerEmit(4, route, data, false, false);
    };

    encodeData(data) {
        try {
            if (!data || data.length === 0) {
                return null
            }
            if (Array.isArray(data) === false) {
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

    decodeData(dataString) {

    }

    on(route, callback) {
        this.registerOn(null, route, callback);
    };

    listen(route, callback) {
        this.registerListen(null, route, callback);
    }

    registerOn(uuid, route, callback) {
        if (route === "connection" && this.config.handshake_complete) {
            return callback()
        }
        if (this.onQueue.has(route) === false) {
            this.onQueue.set(route, new Map())
        }
        const routeOnQueue = this.onQueue.get(route);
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

    registerListen(uuid, route, callback) {
        if (this.listenQueue.has(route) === false) {
            this.listenQueue.set(route, new Map())
        }
        const routeListenQueue = this.listenQueue.get(route);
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

    /**
     * 
     * @param { function } callback 
     */
    onAny(callback) {
        this.onAnyQueue.set(crypto.randomUUID(), callback);
    }

    transfer(route, buffer, options, callback) {
        switch (arguments.length) {
            case 3:
                callback = typeof arguments[2] === "function" ? arguments[2] : null;
                options = callback ? null : arguments[2];
                break;
        }
        this.registerTransfer(null, route, buffer, options, callback);
    }

    executeTransfer(transferRoute, transferUuid, progressRequested) {
        if (this.config.handshake_complete === false) {
            return
        };
        const transferRouteQueue = this.transferQueue.get(transferRoute);
        const {
            buffer_chunked: transferBufferChunked,
            route,
            options,
            progress
        } = transferRouteQueue.get(transferUuid);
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
        this.webSocket.send(packetEncoded);
        const transferDataset = transferRouteQueue.get(transferUuid);
        transferDataset.progress = progressRequested;
        this.transferQueue.set(transferDataset);
        if (!transferDataset.callback) {
            return
        }
        transferDataset.callback({
            status: progressRequested < 100 ? "pending" : "done",
            progress: progressRequested
        })
    }

    registerTransfer(uuid, route, buffer, options, callback) {
        if (!this.transferQueue.has(route)) {
            this.transferQueue.set(route, new Map())
        };
        const routeTransferQueue = this.transferQueue.get(route);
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
        const fileByteArray = [];
        const array = new Uint8Array(buffer)
        for (const a of array) {
            fileByteArray.push(a)
        }
        const tmpArray = [];
        let iteration = 0;
        let index = 0;
        while (iteration < 100) {
            const chunk = fileByteArray.slice(index, index + chunkSize);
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