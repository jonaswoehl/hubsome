import express from "express";
// import http from "http";
import https from "https";
import { WebSocketServer } from "ws";
import { promises as fs } from "fs";
import path from "path";
import * as config from "./config.js";
import * as shared from "./scripts/shared/index.js";
import { boot, schedule, cache } from "./scripts/core/index.js";
const core = {
    boot: boot,
    schedule: schedule,
    cache: cache
}
const app = express();
// const server = http.createServer(app);
const server = https.createServer({
    key: await fs.readFile(path.join(config.app.root, config.app.certificate.path, config.app.certificate.directory, "key.pem")),
    cert: await fs.readFile(path.join(config.app.root, config.app.certificate.path, config.app.certificate.directory, "cert.pem"))
    // passphrase: "elaskon_hub_2023"
}, app);

class SocketServer {
    constructor(server) {

        this.webSocketServer = new WebSocketServer({
            server: server
        });

        this.clientRegistry = new Map();
        this.onQueue = new Map();
        this.emitQueue = new Map();

        this.webSocketServer.on("connection", function(webSocket) {
            console.log("wss connection established");
            // handshake
            const clientUuid = shared.uuid.create();
            this.clientRegistry.set(clientUuid, webSocket);
            webSocket.client_uuid = clientUuid;
            const emitUuid = shared.uuid.create();
            this.registerEmit(
                emitUuid, 
                clientUuid, 
                new this.SocketPacketOutgoing(emitUuid, "_handshake", {
                    client_uuid: clientUuid
                })
            );
            this.executeEmit(emitUuid)

            webSocket.on("close", function(code, reason) {
                this.clientRegistry.delete(webSocket.client_uuid);
            }.bind(this));

            webSocket.on("message", function(emitData) {
                const packet = new this.SocketPacketIncoming(emitData);
                const { namespace, route, data, callback } = packet;
                const callbackArguments = this.processData(webSocket.client_uuid, data);
                if (this.onQueue.has(route)) {
                    this.onQueue.get(route)(...callbackArguments);
                }
            }.bind(this));

        }.bind(this));

        this.webSocketServer.on("close", function() {
            console.log("WSS CONNECTION CLOSED")
        });
        
        this.SocketPacketIncoming = class SocketPacketIncoming {
            constructor(string) {
                try {
                    const packetDecoded = JSON.parse(string);
                    const dataDecoded = JSON.parse(packetDecoded.data);
                    this.uuid = packetDecoded.uuid;
                    this.namespace = packetDecoded.namespace;
                    this.route = packetDecoded.route;
                    this.data = dataDecoded;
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

        this.EmitQueueDataset = class EmitQueueDataset {
            constructor(clientUuid, packet) {
                this.client_uuid = clientUuid;
                this.packet = packet;
            }
        }

        this.processData = function(clientUuid, data) {
            const regexCallback = /^callback\//gm;
            const dataProcessed = [];
            for (const item of data) {
                if (regexCallback.test(item)) {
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
            const websocket = this.clientRegistry.get(clientUuid);
            return websocket
        } catch(error) {
            throw error
        }
    }

    emitCallback(clientUuid, callbackUuid, data) {
        try {
            console.log("EMIT CALLBACK");
            console.log(callbackUuid)
            console.log(data)
            this.registerEmit(null, clientUuid, new this.SocketPacketOutgoing(null, "_callback", {
                uuid: callbackUuid,
                data: data
            }));
        } catch(error) {
            throw error
        }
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

    of(namespace) {

    }

    on(route, callback) {
        this.onQueue.set(route, callback);
    }

    once(route, callback) {

    }
}

const socketCustom = new SocketServer(server);

socketCustom.on("test", function(data, callback) {
    callback("is working")
})


// --------------------------------------------------
// App initiliazation
// Registering of view engine
// --------------------------------------------------

await core.boot.execute();
core.schedule.executeDefault();

// session needs to be defined before the routes so it is available for them
import session from "./scripts/session/setup/index.js";
session(app);

// sockets need to be defined before the routes so they are available for them
import socket from "./scripts/socket/connection.js";
socket(server);

// routing is configured in the routes directory
import routes from "./routes/index.js";
routes(app);

// --------------------------------------------------
// Starting the app
// --------------------------------------------------
server.listen(config.app.port, function () {
    console.log(`https server listening on port ${config.app.port}`);
})