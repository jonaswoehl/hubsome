const express = require("express");
var app = express.Router();

/*
handling of requests via https://partner.elaskon.de/dashboard
*/
app.get("/:token", function(req, res) {
  // render the dashboard
  res.render("default", {
    content: "inside share route"
  });
})

module.exports = app;
