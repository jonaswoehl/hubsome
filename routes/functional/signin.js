/*
built in modules
*/
import express from "express";
const router = express.Router();
import path from "path";
import { promises as fs } from "fs";
import bodyParser from "body-parser";
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";
import * as email from "../../scripts/email/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as core from "../../scripts/core/index.js";

/*
POST request
dynamic handling of sign in requests for frontend and backend
usage in html forms:
member: <form action="/signin" method="post"></form>
user: <form action="/signin/user" method="post"></form>
*/
router.post("/:target?", bodyParser.urlencoded({ extended: true }), async function(req, res, next) {
    console.log(req.body)
    // get the target dynamically from the post URL
    const target = req.params.target;
    // get the input email address from the <input name="email"> tag
    const emailAddress = req.body.email;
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
    const themeActive = core.cache.theme.get("data");
    switch (resource) {
        case "user":
            renderEngine = core.engine.backend;
            viewDirectory = "views";
            break;
        default:
            renderEngine = core.engine.frontend;
            viewDirectory = `content/themes/${themeActive.file.name}/views`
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
                throw new shared.status.Status(403)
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
            const tokenData = await database.token.data.getByToken(token);
            // send an email with the sign in token to the successfully verified email address
            await email.signin.send(recipientData, tokenData, resource, req.sessionID);
            // redirect and render a confirmation site
            // display information of the request as confirmation
            try {
                await fs.access(path.join(config.app.root, viewDirectory, "status.hbs"));
                viewName = "status.hbs";
            } catch(error) {
                console.log(error)
            }
            const context = {
                status: new shared.status.Status(200),
                route: "signin",
                signin: {
                    resource: resource,
                    resource_data: recipientData
                }
            };
            const cache = core.cache.session.get(req.sessionID);
            const html = await renderEngine.renderViewFromFile(path.join(viewDirectory, viewName), {...cache, ...context});
            res.send(html)
        } else {
            throw new shared.status.Status(403)
        }
    } catch(error) {
        console.log(error)
        try {
            await fs.access(path.join(config.app.root, viewDirectory, "status.hbs"));
            viewName = "status.hbs";
        } catch(error) {

        }
        const html = await renderEngine.renderViewFromFile(path.join(viewDirectory, viewName), {
            status: new shared.status.Status(400),
            error: error
        });
        res.send(html);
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
    const token = req.params.token;
    const cacheThemeView = core.cache.theme.get("view");
    try {
        // verify the token
        // if it is invalid, throw an error
        try {
            await database.token.data.verify(token);
        } catch(error) {
            throw new shared.status.Status(403)
        }
        const tokenData = await database.token.data.getByToken(token);
        // avoid tracking of signin event if the token was generated as part of the impersonation from the backend
        if (tokenData.config == null || (typeof tokenData.config == "object" && "impersonate" in tokenData.config == false)) {
            // create a record in the event table
            await database.event.data.create(tokenData.resource, tokenData.resource_uuid, "signin");
        }
        if ("guest" in req.session) {
            await database.guest.data.clearBySessionId(req.sessionID);
            delete req.session.guest;
        }
        // write the data of the member or user into the session
        const resourceData = await database[tokenData.resource].data.get(tokenData.resource_uuid);
        req.session[tokenData.resource] = {
            uuid: resourceData.uuid
        };
        if ("signin" in req.session == false) {
            req.session.signin = {};
        }
        // check if the token contains a redirect url
        const targetUrlFrontend = tokenData.config !== null && "redirect" in tokenData.config ? tokenData.config.redirect : "/";
        // destroy the token after it was used successfully for signing in
        await database.token.data.destroy(tokenData.resource, token);
        // clear the cache for the session id in case one already exists (e.g. already signed in to the backend) and to force a rebuild
        core.cache.session.clearBySession(req.sessionID);
        // redirect to appropriate landingpage
        switch (tokenData.resource) {
            case "user":
                req.session.signin.backend = true;
                res.redirect("/backend");
                break;
            default:
                req.session.signin.frontend = true;
                res.redirect(targetUrlFrontend);
                break;
        }
    } catch(error) {
        return res.render(cacheThemeView.includes("status") ? "status" : "default", {
          status: error
        })
    }
})

export default router;