import * as database from "../database/index.js";
import { Server } from "socket.io";
import socketFrontendRoute from "./frontend.js";
import socketBackendRoute from "./backend.js";
import { sessionCookieName } from "../session/setup/index.js";
import { cache as cacheTheme } from "../core/cache/theme.js";
import * as core from "../core/index.js";

const socketExtension = new Map();
const socketSession = new Map();
const socketListener = new Map();

export default function (server) {
    const socket = new core.server.websocket.Server(server);
    const namespaceFrontend = socket.of("/");
    const namespaceBackend = socket.of("/backend");
    /*
    namespaceFrontend.use(async function(socket, next) {
        const sessionId = getSessionIdFromSocket(socket);
        console.log(`socket request from session id ${sessionId}`)
        const sessionData = await getSessionDataFromSocket(socket);
        socketFrontendRoute(socket, sessionData)
        next();
    })
    */

    namespaceFrontend.on("connection", function() {
        console.log(arguments)
        console.log("INTERNAL CONNECTION EVENT")
    })

    namespaceFrontend.on("disconnection", function() {
        console.log("INTERNAL DISCONNECT EVENT")
    })

    namespaceFrontend.on("connection", async function (socket) {
        const sessionData = await getSessionDataFromSocket(socket);
        // execute all pending callbacks
        socketSession.set(sessionData.session_id, socket);
        executeSocketCallback(sessionData.session_id);
        // clear the caches when the socket disconnects
        socket.on("disconnection", function() {
            socketSession.delete(sessionData.session_id);
            socketExtension.delete(sessionData.session_id)
        });
        // callback for client-side listener calls
        socket.on("listener", async function(listenerData) {
            console.log("LISTENER CALLBACK WORKING")
            try {
                console.log(socketListener)
                if (socketListener.has(sessionData.session_id) === false) {
                    throw "session id not present in socketListener map"
                }
                const listenerSession = socketListener.get(sessionData.session_id);
                const { uuid, target } = listenerData;
                console.log(listenerData)
                console.log(listenerSession)
                console.log(this)
                if (listenerSession.has(uuid) === false) {
                    throw `listener with uid ${uuid} not found in session listener map for session id ${sessionData.session_id}`
                }
                const { name, data } = listenerSession.get(uuid);
                const listenerTheme = cacheTheme.get("listener");
                if (name in listenerTheme === false) {
                    throw `listener "${name}" not found in theme`
                };
                // execute the listener
                listenerTheme[name](target, data, await core.context.listener.get(sessionData.session_id));
            } catch(error) {
                console.log(error)
            }
        });
        // proceed to the actual socket routes
        socketFrontendRoute(socket, sessionData);
    });

    /*
    // setup for all namespaces
    const io = new Server(server, {
        // allow buffers of up to one gigabyte
        maxHttpBufferSize: 1e9,
        allowEIO3: true
    });

    // ----------
    // frontend
    // ----------
    const namespaceFrontend = io.of("/");
    // no particular verification needed since the socket should also be available in general if no member is signed in
    namespaceFrontend.on("connection", async function (socket) {
        const sessionData = await getSessionData(socket);
        // execute all pending callbacks
        socketSession.set(sessionData.session_id, socket);
        executeSocketCallback(sessionData.session_id);
        // clear the caches when the socket disconnects
        socket.on("disconnect", (function() {
            socketSession.delete(this);
            socketExtension.delete(this)
        }).bind(sessionData.session_id));
        // callback for client-side listener calls
        socket.on("listener", (async function(listenerData) {
            try {
                if (socketListener.has(this) === false) {
                    throw "session id not present in socketListener map"
                }
                const listenerSession = socketListener.get(this);
                const { uuid, target } = listenerData;
                if (listenerSession.has(uuid) === false) {
                    throw `listener with uid ${uuid} not found in session listener map for session id ${this}`
                }
                const { name, data } = listenerSession.get(uuid);
                const listenerTheme = cacheTheme.get("listener");
                if (name in listenerTheme === false) {
                    throw `listener "${name}" not found in theme`
                };
                // execute the listener
                listenerTheme[name](target, data, await core.context.listener.get(this));
            } catch(error) {
                console.log(error)
            }
        }).bind(sessionData.session_id));
        // proceed to the actual socket routes
        socketFrontendRoute(socket, sessionData);
    })
    // ----------
    // backend
    // ----------
    const namespaceBackend = io.of("/backend");
    // middleware for doing the authorization
    namespaceBackend.use(async function (socket, next) {
        try {
            const sessionData = await getSessionData(socket);
            // check if a user object was created and if it contains a uuid
            if ("user" in sessionData.data === false || "uuid" in sessionData.data.user === false) {
                next(new Error("access denied"))
            }
            next();
        } catch (error) {
            next(new Error(error))
        }
    })
    // routing
    namespaceBackend.on("connection", async function (socket) {
        const sessionData = await getSessionData(socket);
        socketBackendRoute(socket, sessionData);
    });
    */
};

/**
 * 
 * @param {*} socket the socket object the extract the session id from
 * @returns 
 */
function getSessionIdFromSocket(socket) {
    // get the session id from the header of the socket request
    const regex = new RegExp(`.*${sessionCookieName}=s%3A|\\..*`, "g");
    return socket.handshake.headers.cookie.replace(regex, "")
}

async function getSessionDataFromSocket(socket) {
    try {
        const sessionId = getSessionIdFromSocket(socket);
        const sessionData = await database.session.data.getBySessionId(sessionId);
        if (sessionData === null) {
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
function executeSocketCallback(sessionId) {
    if (socketSession.has(sessionId) && socketExtension.has(sessionId)) {
        const callbackArray = socketExtension.get(sessionId);
        const socket = socketSession.get(sessionId);
        for (const { uuid, data, route } of callbackArray) {
            socket.emit(route, {
                status: "success",
                uuid: uuid,
                data: data
            })
        }
        socketExtension.delete(sessionId)
    }
}

/**
 * 
 * @param {*} sessionId 
 * @param {*} callbackUuid 
 * @param {*} callbackData 
 * @param {*} callbackRoute 
 */
function addSocketCallback(sessionId, callbackUuid, callbackData, callbackRoute) {
    if (socketExtension.has(sessionId) === false) {
        socketExtension.set(sessionId, [])
    }
    const callbackArray = socketExtension.get(sessionId);
    callbackArray.push({
        uuid: callbackUuid,
        data: callbackData,
        route: callbackRoute
    });
    socketExtension.set(sessionId, callbackArray);
    executeSocketCallback(sessionId);
}

/**
 * 
 * @param { string } sessionId 
 * @param { string } listenerUuid 
 * @param { string } listenerName 
 * @param { string } listenerEvent 
 * @param { object } listenerData 
 */
function addSocketSessionListener(sessionId, listenerUuid, listenerName, listenerEvent, listenerData) {
    if (socketListener.has(sessionId) === false) {
        socketListener.set(sessionId, new Map());
    };
    const map = socketListener.get(sessionId);
    map.set(listenerUuid, {
        name: listenerName,
        event: listenerEvent,
        data: listenerData
    });
    socketListener.set(sessionId, map);
};

function clearSocketSessionListener(sessionId) {
    socketListener.delete(sessionId);
}

export { getSessionIdFromSocket, socketExtension, socketSession, addSocketSessionListener, clearSocketSessionListener, addSocketCallback, executeSocketCallback }