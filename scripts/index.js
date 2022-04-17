const database = require("./database");
const email = require("./email");
const session = require("./session");
const shared = require("./shared");
const socket = require("./socket");

module.exports = {
  database: database,
  email: email,
  session: session,
  shared: shared,
  socket: socket
}
