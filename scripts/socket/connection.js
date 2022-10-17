import * as database from "../database/index.js";
import {Server} from "socket.io";
import socketFrontendRoute from "./frontend.js";
import socketBackendRoute from "./backend.js";

export default function(server) {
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
  let sessionData;
  // generic function that pulls the current session data of the request and overwrites the globals varials sessionId and sessionData
  function refreshSessionData(socket) {
    return new Promise(async function(resolve, reject) {
      try {
        // get the session id from the header of the socket request
        const sessionId = socket.handshake.headers.cookie.replace(/.*session_cookie_name=s%3A|\..*/g, "");
        await database.session.data.updateSocketId(sessionId, socket.id);
        // get the data for this particular session stored in the database
        sessionData = await database.session.data.getBySessionId(sessionId);
        sessionData.data = JSON.parse(sessionData.data);
        resolve();
      } catch(error) {
        reject(error)
      }
    })
  }
  // ----------
  // frontend
  // ----------
  const namespaceFrontend = io.of("/");
  namespaceFrontend.use(async function(socket, next) {
    try {
      // update the sessionData variable to get the current data from the correct session
      await refreshSessionData(socket);
      // proceed to the next middleware without any permission checks, since the frontend socket should be accessible in general
      next();
    } catch(error) {
     next(new Error(error)) 
    }
  })
  // no particular verification needed since the socket should also be available in general if no member is signed in
  namespaceFrontend.on("connection", function(socket) {
    socketFrontendRoute(socket, sessionData);
  })
  // ----------
  // backend
  // ----------
  const namespaceBackend = io.of("/backend");
  // middleware for doing the authorization
  namespaceBackend.use(async function(socket, next) {
    try {
      await refreshSessionData(socket);
      // check if a user object was created and if it contains a uuid
      if ("user" in sessionData.data && "uuid" in sessionData.data.user) {
        // only proceed to the middleware with the actual routes for the backend if the authorization was verified
        next();
      } else {
        next(new Error("access denied"))
      }
    } catch(error) {
      next(new Error(error))
    }
  })
  // routing
  namespaceBackend.on("connection", function(socket) {
    socketBackendRoute(socket, sessionData);
  });
};
