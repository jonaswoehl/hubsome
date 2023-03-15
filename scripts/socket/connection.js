import * as database from "../database/index.js";
import { Server } from "socket.io";
import socketFrontendRoute from "./frontend.js";
import socketBackendRoute from "./backend.js";
import { sessionCookieName } from "../session/setup/index.js";

const socketExtension = new Map();
const socketSession = new Map();

export default function (server) {
    // setup for all namespaces
    const io = new Server(server, {
        // allow buffers of up to one gigabyte
        maxHttpBufferSize: 1e9,
        allowEIO3: true
    });
    // ----------
    // session id
    // ----------
    // global variables for all socket routes
    let sessionData = null;
    // generic function that pulls the current session data of the request and overwrites the globals varials sessionId and sessionData
    async function refreshSessionData(socket) {
        try {
            const sessionId = getSessionIdFromSocket(socket);
            // get the data for this particular session stored in the database
            sessionData = await database.session.data.getBySessionId(sessionId);
            return true
        } catch (error) {
            throw error
        }
    }
    // ----------
    // frontend
    // ----------
    const namespaceFrontend = io.of("/");
    namespaceFrontend.use(async function (socket, next) {
        try {
            // update the sessionData variable to get the current data from the correct session
            await refreshSessionData(socket);
            // proceed to the next middleware without any permission checks, since the frontend socket should be accessible in general
            next();
        } catch (error) {
            next(new Error(error))
        }
    })
    // no particular verification needed since the socket should also be available in general if no member is signed in
    namespaceFrontend.on("connection", function (socket) {
        // execute all pending callbacks
        socketSession.set(sessionData.session_id, socket);
        executeSocketCallback(sessionData.session_id);
        // clear the caches when the socket disconnects
        socket.on("disconnect", function() {
            socketSession.delete(sessionData.session_id);
            socketExtension.delete(sessionData.session_id)
        });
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
            await refreshSessionData(socket);
            // check if a user object was created and if it contains a uuid
            if ("user" in sessionData.data && "uuid" in sessionData.data.user) {
                // only proceed to the middleware with the actual routes for the backend if the authorization was verified
                next();
            } else {
                next(new Error("access denied"))
            }
        } catch (error) {
            next(new Error(error))
        }
    })
    // routing
    namespaceBackend.on("connection", function (socket) {
        socketBackendRoute(socket, sessionData);
    });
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

/**
 * 
 * @param {string} sessionId the session id the callback was initialized for
 */
function executeSocketCallback(sessionId) {
    if (socketSession.has(sessionId) && socketExtension.has(sessionId)) {
        const callbackArray = socketExtension.get(sessionId);
        const socket = socketSession.get(sessionId);
        for (const { uuid, data } of callbackArray) {
            socket.emit("render/async", {
                uuid: uuid,
                data: data
            })
        }
        socketExtension.delete(sessionId)
    }
}

export { getSessionIdFromSocket, socketExtension, executeSocketCallback }