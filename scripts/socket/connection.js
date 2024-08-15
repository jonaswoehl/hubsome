import * as database from "../database/index.js";
import socketFrontendRoute from "./frontend.js";
import socketBackendRoute from "./backend.js";
import * as core from "../core/index.js";
import * as config from "../../config.js";

const socketExtension = new Map();
const socketSession = new Map();
const socketListener = new Map();
const clientListener = new Map();
const clientAsync = new Map();
const clientSocket = new Map();
const clientCallbackQueue = new Map();
const sessionClient = new Map();

export default function (server) {
    const socket = new core.server.websocket.Server(server);
    const namespaceFrontend = socket.of("/");

    socket.on("connection", async function(socket) {
        socket.session = await getSessionDataFromSocket(socket);
        const target = socket.namespace === "/backend" ? "backend" : "frontend";
        registerSessionSocket(socket, target);
        registerClient(socket);
        socket.on("listener", async function(listenerData) {
            try {
                if (!clientListener.has(socket.handshake.client_uuid)) {
                    throw `client uuid not found in client listener map`
                }
                const listenerClient = clientListener.get(socket.handshake.client_uuid);
                const { 
                    uuid, 
                    target: clientTarget, 
                    self,
                    trigger 
                } = listenerData;
                if (!listenerClient.has(uuid)) {
                    throw `${target} listener with uuid ${uuid} not found in client listener map for session id ${socket.session.session_id} and client uuid ${socket.handshake.client_uuid}`
                }
                const { name, data } = listenerClient.get(uuid);
                const triggerData = trigger ? listenerClient.get(trigger).data : null;
                const listenerOptions = [clientTarget, trigger ? {...data, ...triggerData} : data];
                let listenerTarget;
                switch (target) {
                    case "frontend":
                        listenerTarget = core.cache.theme.get("listener");
                        listenerOptions.push(core.cache.session.get(socket.session.session_id, target, false));
                        break;
                    case "backend":
                        listenerTarget = core.cache.core.get("listener", false);
                        break;
                }
                listenerOptions.push(await core.context.listener.get(socket.session.session_id, socket.handshake.client_uuid, target));
                if (name in listenerTarget === false) {
                    throw `listener ${name} for ${target} not found in theme`
                };
                // execute the listener
                listenerTarget[name].bind(self)(...listenerOptions);
            } catch(error) {
                console.log(error)
            }
        });
        socket.on("register-listener", function(listenerArray) {
            const {
                handshake: {
                    client_uuid
                },
                session: {
                    session_id
                }
            } = socket;
            if (!Array.isArray(listenerArray)) {
                return
            }
            if (listenerArray.length === 0) {
                return
            }
            const sessionListener = socketListener.get(session_id)[target];
            const clientListenerMap = clientListener.get(client_uuid) ?? new Map();
            for (const uuid of listenerArray) {
                clientListenerMap.set(uuid, sessionListener.get(uuid));
            }
            clientListener.set(client_uuid, clientListenerMap);
        });

        socket.on("register-async", function(asyncArray) {
            const {
                handshake: {
                    client_uuid
                },
                session: {
                    session_id
                }
            } = socket;
            if (!Array.isArray(asyncArray)) {
                return
            }
            if (asyncArray.length === 0) {
                return
            }
            const sessionCallback = socketExtension.get(session_id);
            if (!sessionCallback) {
                return
            }
            for (const uuid of asyncArray) {
                if (!sessionCallback.has(uuid)) {
                    console.log(`async uuid ${uuid} not found for client ${client_uuid}`)
                    clientAsync.set(uuid, client_uuid)
                    continue
                }
                const { route, data } = sessionCallback.get(uuid);
                addClientCallback(client_uuid, uuid, data, route);
                sessionCallback.delete(uuid);
            }
        })
    })

    socket.on("disconnection", function(socket) {
        // unregisterClient(socket);
        // clearSessionListener(socket.session.session_id, target);
        // unregisterSessionSocket(socket.session.session_id, target);
    })

    namespaceFrontend.on("connection", function (socket) {
        // proceed to the actual socket routes
        socketFrontendRoute(socket, socket.session);
    });
    

    const namespaceBackend = socket.of("/backend");
    // middleware for doing the authorization
    namespaceBackend.use(async function (socket, next) {
        try {
            // const sessionData = await getSessionDataFromSocket(socket);
            // check if a user object was created and if it contains a uuid
            if ("user" in socket.session.data === false || "uuid" in socket.session.data.user === false) {
                next(new Error("access denied"))
            }
            next();
        } catch (error) {
            next(new Error(error))
        }
    })
    // routing
    namespaceBackend.on("connection", async function (socket) {
        // const sessionData = await getSessionDataFromSocket(socket);
        socketBackendRoute(socket, socket.session);
    });
};

/**
 * 
 * @param {*} socket the socket object the extract the session id from
 * @returns 
 */
function getSessionIdFromSocket(socket) {
    const setting = core.cache.core.get("setting");
    // get the session id from the header of the socket request
    const regex = new RegExp(`.*${setting.core.security.session.general.key}=s%3A|\\..*`, "g");
    return socket.handshake.headers.cookie.replace(regex, "")
}

async function getSessionDataFromSocket(socket) {
    try {
        const sessionId = getSessionIdFromSocket(socket);
        const sessionData = await database.session.data.getBySessionId(sessionId);
        if (!sessionData) {
            throw "no session data found"
        }
        return sessionData
    } catch (error) {
        throw error
    }
}

function registerClient(socket) {
    clientSocket.set(socket.handshake.client_uuid, socket);
    if (!sessionClient.has(socket.session.session_id)) {
        sessionClient.set(socket.session.session_id, new Set())
    }
    sessionClient.get(socket.session.session_id).add(socket.handshake.client_uuid);
    try {
        executeClientCallback(socket.handshake.client_uuid)
    } catch(error) {}
}

function unregisterClient(socket) {
    clientSocket.delete(socket.handshake.client_uuid);
    if (sessionClient.has(socket.session.session_id)) {
        sessionClient.get(socket.session.session_id).delete(socket.handshake.client_uuid);
    }
    clientListener.delete(socket.handshake.client_uuid)
}

function addClientCallback(clientUuid, callbackUuid, callbackData, callbackRoute) {
    if (!clientCallbackQueue.has(clientUuid)) {
        clientCallbackQueue.set(clientUuid, new Set())
    }
    clientCallbackQueue.get(clientUuid).add({
        uuid: callbackUuid,
        data: callbackData,
        route: callbackRoute
    })
    try {
        executeClientCallback(clientUuid)
    } catch(error) {
        let iteration = 0;
        const interval = setInterval(function() {
            try {
                executeClientCallback(clientUuid);
                clearInterval(interval)
            } catch(error) {
                console.log(`error at client callback iteration ${iteration}`);
                iteration++;
                if (iteration === 5) {
                    clearInterval(interval)
                }
            }
        }, 1000)
    }
}

function executeClientCallback(clientUuid) {
    if (!clientCallbackQueue.has(clientUuid)) {
        throw `client ${clientUuid} not found in client callback queue`
    }
    if (!clientSocket.has(clientUuid)) {
        throw `no socket for client ${clientUuid} found`
    }
    const clientSocketInstance = clientSocket.get(clientUuid);
    for (const { uuid, data, route } of clientCallbackQueue.get(clientUuid)) {
        clientSocketInstance.emit(route, {
            status: "success",
            uuid,
            data
        })
    }
    clientCallbackQueue.delete(clientUuid)
}

/**
 * 
 * @param {*} sessionId 
 * @param {*} callbackUuid 
 * @param {*} callbackData 
 * @param {*} callbackRoute 
 */
function addSessionCallback(sessionId, callbackUuid, callbackData, callbackRoute) {
    if (clientAsync.has(callbackUuid)) {
        addClientCallback(clientAsync.get(callbackUuid), callbackUuid, callbackData, callbackRoute)
    } else {
        if (!socketExtension.has(sessionId)) {
            socketExtension.set(sessionId, new Map())
        }
        socketExtension.get(sessionId).set(callbackUuid, {
            data: callbackData,
            route: callbackRoute
        });
    }
}

/**
 * 
 * @param { string } sessionId 
 * @param { string } listenerUuid 
 * @param { string } listenerName 
 * @param { string } listenerEvent 
 * @param { object } listenerData 
 */
function addSessionListener(sessionId, target, listenerUuid, listenerName, listenerEvent, listenerData, listenerOptions) {
    if (!socketListener.has(sessionId)) {
        socketListener.set(sessionId, {
            frontend: new Map(),
            backend: new Map()
        });
    };
    socketListener.get(sessionId)[target].set(listenerUuid, {
        name: listenerName,
        event: listenerEvent,
        data: listenerData,
        options: listenerOptions
    });
};

function clearSessionListener(sessionId, target) {
    if (!target) {
        target = "frontend"
    }
    if (!socketListener.has(sessionId)) {
        return
    }
    const sessionListenerRegistry = socketListener.get(sessionId);
    sessionListenerRegistry[target] = new Map();
    // socketListener.set(sessionId, sessionListenerRegistry);
}

function unregisterSessionSocket(sessionId, target) {
    if (!target) {
        target = "frontend"
    }
    if (!socketSession.has(sessionId)) {
        return
    }
    const dataset = socketSession.get(sessionId);
    dataset[target] = null;
    // socketSession.set(sessionId, dataset);
}

function registerSessionSocket(socket, target) {
    if (!socketSession.has(socket.session.session_id)) {
        socketSession.set(socket.session.session_id, {
            frontend: null,
            backend: null
        })
    }
    const dataset = socketSession.get(socket.session.session_id);
    dataset[target] = socket;
}

export { 
    getSessionIdFromSocket, 
    socketSession, 
    addSessionListener, 
    clearSessionListener, 
    addSessionCallback, 
    unregisterSessionSocket,
    addClientCallback,
    clientSocket,
    sessionClient
}