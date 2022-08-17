/*
built in modules
*/
import express from "express";
const router = express.Router();
import path from "path";
import fs from "fs";
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";
import * as email from "../../scripts/email/index.js";
import * as session from "../../scripts/session/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as engine from "../../scripts/engine/index.js";
import * as file from "../../scripts/file/index.js";
import * as route from "../../scripts/route/index.js";
import * as core from "../../scripts/core/index.js";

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
  // choose the right rendering engine depending on the source of the signin request
  let renderEngine;
  let viewDirectory;
  let viewName = "default.hbs";
  switch (resource) {
    case "user":
      renderEngine = engine.backend();
      viewDirectory = "views";
      break;
    default:
      renderEngine = engine.frontend();
      viewDirectory = "content/themes/partner.elaskon.de-theme/views"
      break;
  }
  try {
    // evaluate the result of the check
    if (emailAdressIsVerified) {
      // get the uuid of the member or user
      const uuid = await database[resource].data.getUuid(emailAddress);
      // get the data of the user that requested the signin
      const recipientData = await database[resource].data.get(uuid);
      // get the business data if the user is assigned to a business
      const recipientBusiness = recipientData.business_uuid !== null ? await database.business.data.get(recipientData.business_uuid) : null;
      // check if either the user or the business is not marked as active
      // if so, deny the signin
      if (recipientData.active == false || (recipientBusiness !== null && recipientBusiness.active == false)) {
        throw new shared.error.Create(403)
      }
      // generate a token for the sign in event
      const token = shared.token.create(config.security.token_length);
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
      await database.token.data.register(resource, uuid, token, tokenConfig, shared.token.getExpiryDate(new Date()));
      let tokenData = await database.token.data.getByToken(token)
      // send an email with the sign in token to the successfully verified email address
      await email.signin.send(recipientData, tokenData, resource);
      // redirect and render a confirmation site
      // display information of the request as confirmation
      if (fs.existsSync(path.join(config.app.root, viewDirectory, "success.hbs")) == true) {
        viewName = "success.hbs"
      }
      let context = {
        status: "success",
        route: "signin",
        signin: {
          email_address: emailAddress
        }
      };
      // get the public available context, e.g. for displaying brand information
      await route.context.getPublic(context);
      renderEngine.renderView(path.join(viewDirectory, viewName), context, function(error, html) {
        if (error) {
          throw `error rendering success view: ${error}`
        } else {
          res.send(html)
        }
      })
    } else {
      throw "email not verified"
    }
  } catch(error) {
    if (fs.existsSync(path.join(config.app.root, viewDirectory, "error.hbs")) == true) {
      viewName = "error.hbs"
    }
    renderEngine.renderView(path.join(viewDirectory, viewName), {
      status: "error",
      error: error
    }, function(error, html) {
      res.send(html)
    })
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
    if (tokenData.config == null || (typeof tokenData.config == "object" && "impersonate" in tokenData.config == false)) {
      // create a record in the history table
      await database.history.data.create(tokenData.resource, tokenData.resource_uuid, "signin");
    }
    // write the data of the member or user into the session
    let resourceData = await database[tokenData.resource].data.get(tokenData.resource_uuid);
    req.session[tokenData.resource] = {
      uuid: resourceData.uuid
    };
    if ("signin" in req.session == false) {
      req.session.signin = {};
    }
    let targetUrlFrontend = "/";
    if (tokenData.config !== null && "redirect" in tokenData.config) {
      targetUrlFrontend = tokenData.config.redirect
    }
    // destroy the token after it was used successfully for signing in
    await database.token.data.destroy(tokenData.resource, token);
    // clear the cache for the session id in case one already exists (e.g. already signed in to the backend) and to force a rebuild
    await core.cache.clearFrontendBySession(req.sessionID);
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