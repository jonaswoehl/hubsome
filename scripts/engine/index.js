const expressHandlebars = require("express-handlebars");

module.exports = {
  backend: require("./backend")(expressHandlebars),
  frontend: require("./frontend")(expressHandlebars)
}
