const shared = require("../../shared");

module.exports = function(server) {
  // setup of the socket
  const io = require("socket.io")(server, {
    // allow buffers of up to one gigabyte
    maxHttpBufferSize: 1e9
  });
  io.on("connection", function(socket) {
    require("../routes.js")(socket);
  })
};
