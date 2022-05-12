const database = require("../database")
const shared = require("../shared");

module.exports = function(server) {
  // setup for all namespaces
  const io = require("socket.io")(server, {
    // allow buffers of up to one gigabyte
    maxHttpBufferSize: 1e9
  });
  // ----------
  // session id
  // ----------
  let sessionId;
  let sessionData;
  // executes on every namespace call
  io.use(async function(socket, next) {
    // get the session id from the header of the socket request
    sessionId = socket.handshake.headers.cookie.replace(/session_cookie_name=s%3A|\..*/g, "");
    // get the data for this particular session stored in the database
    sessionData = await database.session.getBySessionId(sessionId);
    sessionData.data = JSON.parse(sessionData.data);
    // proceed to the next socket middleware
    next();
  })
  // ----------
  // frontend
  // ----------
  let namespaceFrontend = io.of("/");
  // no particular verification needed since the socket should also be available in general if no member is signed in
  namespaceFrontend.on("connection", function(socket) {
    require("./frontend")(socket, sessionData);
  })
  // ----------
  // backend
  // ----------
  let namespaceBackend = io.of("/backend");
  // middleware for doing the authorization
  namespaceBackend.use(function(socket, next) {
    // check if a user object was created and if it contains a uuid
    if ("user" in sessionData.data && "uuid" in sessionData.data.user) {
      // only proceed to the middleware with the actual routes for the backend if the authorization was verified
      next();
    }
  })
  // routing
  namespaceBackend.on("connection", function(socket) {
    require("./backend")(socket);
  });
  // ----------
  // shared
  // ----------
  let namespaceShared = io.of("/frontend");
};
