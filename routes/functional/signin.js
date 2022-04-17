/*
built in modules
*/
const express = require("express");
var app = express.Router();
/*
custom modules
*/
const database = require("../../scripts/database");
const email = require("../../scripts/email");
const session = require("../../scripts/session");
const shared = require("../../scripts/shared");
const config = require("../../config.js");

/*
POST request
dynamic handling of sign in requests for frontend and backend
usage in html forms:
  member: <form action="/signin/frontend" method="post"></form>
  user: <form action="/signin/backend" method="post"></form>
*/
app.post("/:target", async function(req, res) {
  // get the target dynamically from the post URL
  let target = req.params.target;
  // get the input email address from the <input name="email"> tag
  let emailAddress = req.body.email;
  // evaluate wether user or member data needs to be fetched from the database
  let resource;
  if (target === "frontend") {
    resource = "member"
  } else if (target === "backend") {
    resource = "user"
  };
  // check if a member or user with this email address exists
  let emailAdressIsVerified = await database[resource].email.verify(emailAddress);
  // evaluate the result of the check
  if (emailAdressIsVerified) {
    try {
      // get the uuid of the member or user
      let uuid = await database[resource].data.getUuid(emailAddress);
      // generate a token for the sign in event
      let token = shared.token.create(config.security.token_length);
      // register the token in the database
      await database.token.register(resource, uuid, token);
      // send an email with the sign in token to the successfully verified email address
      email.signin.send(resource, emailAddress, token, "context");
      // redirect and render a confirmation site
      // display information of the request as confirmation
      res.render("site_signin-requested", {
        email: emailAddress
      })
    } catch(error) {
      res.render("site_signin-error", {
        email: emailAddress,
        error: "Die E-Mail-Adresse war korrekt aber es gab ein Problem mit dem Versand des Login-Links.",
        errorMessage: error
      });
    }
  } else {
    res.render("site_signin-error", {
      email: emailAddress,
      error: "Die E-Mail-Adresse war nicht korrekt."
    });
  }
})

/*
GET request
when the user or member got the signin link with the token
a sign in request should always be called with a token
Usage:
  member: https://[domain]/signin/frontend?token=[token]
  user: https://[domain]/signin/backend?token=[token]
*/
app.get("/:target", async function(req, res) {
  // get the target dynamically from the post URL
  let target = req.params.target;
  // evaluate wether user or member data needs to be fetched from the database
  let resource;
  if (target === "frontend") {
    resource = "member"
  } else if (target === "backend") {
    resource = "user"
  };
  // get the token from the URL query
  let token = req.query.token;
  try {
    // get the data associated with the token
    // mainly for getting the uuid
    let tokenData = await database.token.verify(resource, token);
    // create a record in the history table
    await database.history.data.create(resource, tokenData.resource_uuid, "signin");
    // write the data of the member or user into the session
    let resourceData = await database[resource].data.get(tokenData.resource_uuid);
    req.session[resource] = resourceData;
    // destroy the token after it was used successfully for signing in
    await database.token.destroy(resource, token);
    // redirect to appropriate landing page
    switch (resource) {
      case "member":
        res.redirect("/");
        break;
      case "user":
        res.redirect("/backend");
        break;
    }
  } catch(error) {
    res.redirect("/error?message=" + error);
  }
})

module.exports = app;
