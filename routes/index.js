/*
Setup of routes
The middlerwares are defined inside the /routes directory
*/
module.exports = function(app) {
  // ----------
  // functional routes
  // ----------
  app.use("/signin", require("./functional/signin.js"));
  app.use("/signout", require("./functional/signout.js"));
  // ----------
  // error handling
  // ----------
  app.use("/error", require("./functional/error.js"));
  // ----------
  // content routes
  // ----------
  app.use("/api", require("./api"));
  app.use("/backend", require("./backend"));
  // needs to be at the end, otherwise all requests are caught by the "/"
  app.use("/", require("./frontend"));
};
