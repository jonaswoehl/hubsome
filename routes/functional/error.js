/*
built in modules
*/
const express = require("express");
var app = express.Router();

app.get("/", function(req, res) {
  res.render("error", {
    errorMessage: req.query.message
  })
})

module.exports = app;
