/*
built in modules
*/
const express = require("express");
var app = express.Router();
/*
custom modules
*/
const session = require("../../scripts/session");

/*
POST request
handling of sign out requests
differentiating between frontend and backend is not necessary since member or user data will be cleared from the session
usage in html forms:
  <form action="/signout" method="post"></form>
*/
app.post("/", function(req, res) {
  // destroy the session of the member
  session.deregister(req);
  // redirect to the landing page for logging in again
  res.redirect("/");
});

module.exports = app;
