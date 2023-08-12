import * as database from "../database/index.js";
import socketFrontendRoute from "./frontend.js";
import socketBackendRoute from "./backend.js";
import { cache as cacheTheme } from "../core/cache/theme.js";
import * as core from "../core/index.js";
import * as config from "../../config.js";

const socketExtension = new Map();
const socketSession = new Map();
const socketSessionCore = new Map();
const socketListener = new Map();

export default function (server) {
    const socket = new core.server.websocket.Server(server);
    const namespaceFrontend = socket.of("/");
    const namespaceCore = socket.of("/_core");

    socket.on("connection", async function(socket) {
        socket.session = await getSessionDataFromSocket(socket);
        // execute all pending callbacks
        const target = socket.namespace === "/backend" ? "backend" : "frontend";
        registerSessionSocket(socket.session.session_id, socket, target);
        executeSocketCallback(socket.session.session_id, target);
        socket.on("listener", async function(listenerData) {
            try {
                if (!socketListener.has(socket.session.session_id)) {
                    throw "session id not present in socketListener map"
                }
                const listenerSession = socketListener.get(socket.session.session_id)[target];
                const { 
                    uuid, 
                    target: clientTarget, 
                    trigger 
                } = listenerData;
                if (!listenerSession.has(uuid)) {
                    throw `${target} listener with uuid ${uuid} not found in session listener map for session id ${socket.session.session_id}`
                }
                const { name, data } = listenerSession.get(uuid);
                const triggerData = trigger ? listenerSession.get(trigger).data : null;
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
                listenerOptions.push(await core.context.listener.get(socket.session.session_id, target));
                if (name in listenerTarget === false) {
                    throw `listener "${name}" for ${target} not found in theme`
                };
                // execute the listener
                listenerTarget[name](...listenerOptions);
            } catch(error) {
                console.log(error)
            }
        })
    })

    socket.on("disconnection", function(socket) {
        const target = socket.namespace === "/backend" ? "backend" : "frontend";
        unregisterSessionSocket(socket.session.session_id, target);
        clearSocketSessionListener(socket.session.session_id, target);
    })

    namespaceCore.on("connection", function(socket) {
        socketSessionCore.set(socket.session.session_id, socket);
        socket.on("disconnection", function() {
            socketSessionCore.delete(socket.session.session_id);
        })
    })

    namespaceFrontend.on("connection", function (socket) {
        // clear the caches when the socket disconnects
        socket.on("disconnection", function() {
            socketExtension.delete(socket.session.session_id);
        });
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
    // get the session id from the header of the socket request
    const regex = new RegExp(`.*${config.security.session.key}=s%3A|\\..*`, "g");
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

/**
 * 
 * @param {string} sessionId the session id the callback was initialized for
 */
function executeSocketCallback(sessionId, target) {
    if (!socketSession.has(sessionId)) {
        return
    }
    if (!socketExtension.has(sessionId)) {
        return
    }
    const callbackArray = socketExtension.get(sessionId);
    const socketSessionDataset = socketSession.get(sessionId);
    if (!socketSessionDataset[target]) {
        return
    }
    for (const { uuid, data, route } of callbackArray[target]) {
        socketSessionDataset[target].emit(route, {
            status: "success",
            uuid: uuid,
            data: data
        })
    }
    callbackArray[target].clear();
    // socketExtension.set(sessionId, callbackArray)
}

/**
 * 
 * @param {*} sessionId 
 * @param {*} callbackUuid 
 * @param {*} callbackData 
 * @param {*} callbackRoute 
 */
function addSocketCallback(sessionId, target, callbackUuid, callbackData, callbackRoute) {
    if (!target) {
        target = "frontend"
    }
    if (!socketExtension.has(sessionId)) {
        socketExtension.set(sessionId, {
            frontend: new Set(),
            backend: new Set()
        })
    }
    const callbackArray = socketExtension.get(sessionId);
    callbackArray[target].add({
        uuid: callbackUuid,
        data: callbackData,
        route: callbackRoute
    });
    // socketExtension.set(sessionId, callbackArray);
    executeSocketCallback(sessionId, target);
}

/**
 * 
 * @param { string } sessionId 
 * @param { string } listenerUuid 
 * @param { string } listenerName 
 * @param { string } listenerEvent 
 * @param { object } listenerData 
 */
function addSocketSessionListener(sessionId, target, listenerUuid, listenerName, listenerEvent, listenerData, listenerOptions) {
    if (!socketListener.has(sessionId)) {
        socketListener.set(sessionId, {
            frontend: new Map(),
            backend: new Map()
        });
    };
    const sessionListenerRegistry = socketListener.get(sessionId);
    sessionListenerRegistry[target].set(listenerUuid, {
        name: listenerName,
        event: listenerEvent,
        data: listenerData,
        options: listenerOptions
    });
    // socketListener.set(sessionId, sessionListenerRegistry);
};

function clearSocketSessionListener(sessionId, target) {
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

function registerSessionSocket(sessionId, socket, target) {
    if (!target) {
        target = "frontend"
    }
    if (!socketSession.has(sessionId)) {
        socketSession.set(sessionId, {
            frontend: null,
            backend: null
        })
    }
    const dataset = socketSession.get(sessionId);
    dataset[target] = socket;
    // socketSession.set(sessionId, dataset);
}

export { 
    getSessionIdFromSocket, 
    socketExtension, 
    socketSession, 
    socketSessionCore, 
    addSocketSessionListener, 
    clearSocketSessionListener, 
    addSocketCallback, 
    unregisterSessionSocket 
}