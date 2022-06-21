/*
built in modules
*/
import express from "express";
const router = express.Router();
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";
import * as email from "../../scripts/email/index.js";
import * as session from "../../scripts/session/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";

/*
POST request
dynamic handling of sign in requests for frontend and backend
usage in html forms:
  member: <form action="/signin" method="post"></form>
  user: <form action="/signin/user" method="post"></form>
*/
router.post("/:target?", async function(req, res, next) {
  // get the target dynamically from the post URL
  let target = req.params.target;
  // get the input email address from the <input name="email"> tag
  let emailAddress = req.body.email;
  // evaluate wether user or member data needs to be fetched from the database
  // default
  let resource = "member";
  if (target) {
    switch (target) {
      case "backend":
        resource = "user";
        break;
    }
  };
  let emailAdressIsVerified;
  // check if a member or user with this email address exists
  emailAdressIsVerified = await database[resource].data.verifyEmail(emailAddress);
  // fallback
  // check if the submitted email address is an advisor
  if (emailAdressIsVerified == false && resource == "member") {
    resource = "advisor";
    emailAdressIsVerified = await database[resource].data.verifyEmail(emailAddress);
  }
  // evaluate the result of the check
  if (emailAdressIsVerified) {
    try {
      // get the uuid of the member or user
      let uuid = await database[resource].data.getUuid(emailAddress);
      // generate a token for the sign in event
      let token = shared.token.create(config.security.token_length);
      // ----------
      // enable automatic redirecting after successful signin
      // ----------
      // initialize the variable that will hold the token config; defaults to null
      let tokenConfig = null;
      if (req.query.redirect) {
        tokenConfig = {
          redirect: req.query.redirect
        }
      }
      // register the token in the database
      await database.token.data.register(resource, uuid, token, tokenConfig);
      // send an email with the sign in token to the successfully verified email address
      await email.signin.send(emailAddress, token, "context");
      // redirect and render a confirmation site
      // display information of the request as confirmation
      res.render("site_signin-requested", {
        style: {
          content: {
            header: {
              visible: false
            }
          }
        },
        email: emailAddress
      })
    } catch(error) {
      res.render("error", {
        error: {
          message: error
        }
      });
    }
  } else {
    res.render("error", {
      error: {
        message: error
      }
    });
  }
})

/*
GET request
when the user or member got the signin link with the token
a sign in request should always be called with a token
Usage:
  member: https://[domain]/signin/[token]
  user: https://[domain]/signin/[token]
*/
router.get("/:token", async function(req, res) {
  // get the token from the URL query
  let token = req.params.token;
  try {
    // get the data associated with the token
    // mainly for getting the uuid
    let tokenData = await database.token.data.verify(token);
    // avoid tracking of signin event in history if the token was generated as part of the impersonation from the backend
    if (tokenData.config !== null && "impersonate" in tokenData.config == false) {
      // create a record in the history table
      await database.history.data.create(tokenData.resource, tokenData.resource_uuid, "signin");
    }
    // write the data of the member or user into the session
    let resourceData = await database[tokenData.resource].data.get(tokenData.resource_uuid);
    req.session[tokenData.resource] = resourceData;
    if ("signin" in req.session == false) {
      req.session.signin = {};
    }
    let targetUrlFrontend = "/";
    if (tokenData.config !== null && "redirect" in tokenData.config) {
      targetUrlFrontend = tokenData.config.redirect
    }
    // destroy the token after it was used successfully for signing in
    await database.token.data.destroy(tokenData.resource, token);
    // redirect to appropriate landing page
    switch (tokenData.resource) {
      case "advisor":
        req.session.signin.frontend = true;
        res.redirect(targetUrlFrontend);
        break;
      case "member":
        req.session.signin.frontend = true;
        res.redirect(targetUrlFrontend);
        break;
      case "user":
        req.session.signin.backend = true;
        res.redirect("/backend");
        break;
    }
  } catch(error) {
    res.redirect("/error?message=" + error);
  }
})

export default router;