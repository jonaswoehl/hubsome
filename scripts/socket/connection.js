const database = require("../database")
const shared = require("../shared");

module.exports = function(server) {
  // setup for all namespaces
  const io = require("socket.io")(server, {
    // allow buffers of up to one gigabyte
    maxHttpBufferSize: 1e9
  });
  // ----------
  // frontend
  // ----------
  let namespaceFrontend = io.of("/");
  // ----------
  // backend
  // ----------
  let namespaceBackend = io.of("/backend");
  // middleware for doing the authorization
  namespaceBackend.use(async function(socket, next) {
    // get the session id from the header of the socket request
    let sessionId = socket.handshake.headers.cookie.replace(/session_cookie_name=s%3A|\..*/g, "");
    // get the data for this particular session stored in the database
    let sessionData = await database.session.getBySessionId(sessionId);
    sessionData.data = JSON.parse(sessionData.data);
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
