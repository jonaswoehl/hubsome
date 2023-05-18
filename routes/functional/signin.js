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
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as core from "../../scripts/core/index.js";
import * as session from "../../scripts/session/index.js";
import hook from "../../scripts/hook/index.js"

/*
POST request
dynamic handling of sign in requests for frontend and backend
usage in html forms:
member: <form action="/signin" method="post"></form>
user: <form action="/signin/user" method="post"></form>
*/
router.post("/:target?", bodyParser.urlencoded({ extended: true }), async function(req, res, next) {
    const themeActive = core.cache.theme.get("data");
    const target = req.params.target ?? "frontend";
    const viewDirectory = target === "backend" ? "views" : `content/themes/${themeActive.file.name}/views`;
    let viewName = "default.hbs";
    try {
        await fs.access(path.join(config.app.root, viewDirectory, "status.hbs"));
        viewName = "status.hbs";
    } catch(error) {
        console.log(error)
    }
    try {
        const { issuer, resource } = await hook["session/signin/request"](req.sessionID, target, req.body.email, req.query.redirect);
        const context = {
            status: new shared.status.Status(200),
            route: "signin",
            signin: {
                resource: resource,
                issuer: issuer
            }
        };        
        // choose the right rendering engine depending on the source of the signin request
        const cache = core.cache.session.get(req.sessionID);
        const html = await core.engine[target].renderViewFromFile(path.join(viewDirectory, viewName), {...cache, ...context});
        return res.send(html)
    } catch(error) {
        console.log(error)
        try {
            await fs.access(path.join(config.app.root, viewDirectory, "status.hbs"));
            viewName = "status.hbs";
        } catch(error) {

        }
        const html = await core.engine[target].renderViewFromFile(path.join(viewDirectory, viewName), {
            status: new shared.status.Status(400),
            error: error
        });
        return res.send(html);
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
    const cacheThemeView = core.cache.theme.get("view");
    try {
        const { issuer, resource, token } = await hook["session/signin/verify"](req.sessionID, req.params.token);
        if ("guest" in req.session) {
            await database.guest.data.clearBySessionId(req.sessionID);
            delete req.session.guest;
        };
        // check if the token contains a redirect url
        const targetUrlFrontend = token.config !== null && "redirect" in token.config ? token.config.redirect : "/";
        await session.registry.registerIssuer(req, resource, issuer.uuid);
        // redirect to appropriate landingpage
        switch (resource) {
            case "user":
                return res.redirect("/backend");
            default:
                return res.redirect(targetUrlFrontend);
        }
    } catch(error) {
        return res.render(cacheThemeView.includes("status") ? "status" : "default", {
          status: error
        })
    }
})

export default router;