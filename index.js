const express = require("express");
const expressHandlebars = require("express-handlebars");
const bodyParser = require("body-parser");
const app = express();
const server = require("http").createServer(app);
const path = require("path");
const config = require("./config");

const shared = require("./scripts/shared");

// --------------------------------------------------
// App initiliazation
// Registering of view engine
// --------------------------------------------------

// allows for getting data of html forms (e.g. email address on signin)
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({
  extended: true
}));

// session needs to be defined before the routes so it is available for them
require("./scripts/session/setup")(app);

// sockets need to be defined before the routes so they are available for them
require("./scripts/socket/setup/connection")(server);

// routing is configured in the routes directory
require("./routes")(app);

// --------------------------------------------------
// Starting the app
// --------------------------------------------------
server.listen(config.app.port, function() {
  console.log("Example app listening at port: " + config.app.port);
})
