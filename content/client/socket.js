/*
*
*
*
*
*/

class SocketClient {
    constructor(namespace, options) {

        this.webSocket = new WebSocket(`wss://${window.location.hostname}`);

        this.config = {
            connected: false,
            handshake_complete: false,
            client_uuid: null,
            namespace: namespace ? namespace : null
        };

        this.emitQueue = new Map();
        this.onQueue = new Map();
        this.callbackQueue = new Map();
        this.onAnyQueue = new Map();

        this.packetType = {
            0: "connection",
            1: "disconnection",
            2: "heartbeat",
            3: "handshake",
            4: "event",
            5: "callback",
            6: "error"
        };

        this.sendHeartbeat = function () {
            this.registerEmit(2, null, null)
        }.bind(this)

        window.addEventListener("beforeunload", function () {
            this.registerEmit(1, null, null, true, true)
        }.bind(this))

        this.webSocket.addEventListener("open", function (event) {
            this.config.connected = true;
            this.registerEmit(3, null, {
                namespace: namespace
            }, true, true);
            setInterval(this.sendHeartbeat, 50000)
        }.bind(this));

        this.webSocket.addEventListener("message", function (event) {
            const {
                type: packetType,
                route: packetRoute,
                data: packetData,
                uuid: callbackUuid
            } = new this.SocketPacketIncoming(event.data);

            // trigger the onAny client listener
            for (const callback of this.onAnyQueue.values()) {
                if (packetData) {
                    callback(...packetData)
                } else {
                    callback()
                }

            };
            // catch all incoming packets that are not events
            if (packetType !== 4) {
                switch (packetType) {
                    case 3:
                        this.config.handshake_complete = true;
                        this.config.client_uuid = packetData[0].client_uuid;
                        for (const emitUuid of this.emitQueue.keys()) {
                            this.executeEmit(emitUuid)
                        }
                        return
                    case 5:
                        const callback = this.callbackQueue.get(callbackUuid);
                        callback(...packetData);
                        return
                    default:
                        return
                }
            };
            if (this.onQueue.has(packetRoute) === false) {
                console.log(`no listener registered for route ${packetRoute}`)
                return
            }
            const onRouteQueue = this.onQueue.get(packetRoute);
            for (const onCallback of onRouteQueue.values()) {
                if (packetData) {
                    onCallback(...packetData)
                } else {
                    onCallback()
                }

            }
        }.bind(this));

        this.webSocket.addEventListener("close", function (event) {
            this.config.connected = false;
            this.config.handshake_complete = false;
            this.config.client_uuid = null;
            clearInterval(this.sendHeartbeat)
        }.bind(this));


        this.connected = this.config.connected;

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
                            console.log("DETECTED BUFFER")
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
    }

    registerEmit(type, route, data, once, force) {
        const emitUuid = crypto.randomUUID();
        this.emitQueue.set(
            emitUuid,
            {
                type: type,
                data: data ? data : null,
                packet: new this.SocketPacketOutgoing(route, this.encodeData(data)),
                once: once ? once : false,
                force: force ? force : false
            }
        );
        // if the socket is currently connected, execute the emit immediately
        this.executeEmit(emitUuid);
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
        if (emitPacket.route) {
            result += `${emitPacket.route}`
        }
        if (emitPacket.data) {
            result += `${JSON.stringify(emitPacket.data)}`;
        }
        return result
    }

    revokeEmit(emitUuid) {
        this.emitQueue.delete(emitUuid);
    }

    emit(route, ...data) {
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

    registerOn(uuid, route, callback) {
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

    /**
     * 
     * @param { function } callback 
     */
    onAny(callback) {
        this.onAnyQueue.set(crypto.randomUUID(), callback);
    }

};