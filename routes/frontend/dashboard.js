const express = require("express");
var app = express.Router();

/*
handling of requests via https://partner.elaskon.de/dashboard
*/
app.get("/", function(req, res) {
  // render the dashboard
  res.render("frontend/dashboard", {
    status: "already logged in"
  });
})

module.exports = app;
