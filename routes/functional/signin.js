/*
built in modules
*/
import express from "express";
const router = express.Router();
import path from "path";
import bodyParser from "body-parser";
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";
import * as session from "../../scripts/session/index.js";
import * as theme from "../../scripts/theme/index.js";
import hook from "../../scripts/hook/index.js";

/*
POST request
dynamic handling of sign in requests for frontend and backend
usage in html forms:
member: <form action="/signin" method="post"></form>
user: <form action="/signin/user" method="post"></form>
*/
router.post(
    "/:target?",
    bodyParser.urlencoded({ extended: true }),
    async function (req, res, next) {
        const themeActive = core.cache.theme.get("data");
        const target = req.params.target ?? "frontend";
        const viewDirectory =
            target === "backend"
                ? "views"
                : `content/themes/${themeActive.file.name}/views`;
        let viewName = "status.hbs";
        if (target === "frontend") {
            viewName = `${theme.active.getStatusRenderingView(200)}.hbs`;
        }
        try {
            const { issuer, resource } = await hook["session/signin/request"](
                req.sessionID,
                target,
                req.body.email,
                req.query.redirect
            );
            const context = {
                status: new shared.status.Status(200),
                route: "signin",
                signin: {
                    resource: resource,
                    issuer: issuer
                }
            };
            // choose the right rendering engine depending on the source of the signin request
            const cache = core.cache.session.get(req.sessionID, target, true);
            const html = await core.engine[target].renderViewFromFile(
                path.join(viewDirectory, viewName),
                { ...cache, ...context }
            );
            return res.send(html);
        } catch (error) {
            const html = await core.engine[target].renderViewFromFile(
                path.join(viewDirectory, viewName),
                {
                    status: error,
                    error: error
                }
            );
            return res.send(html);
        }
    }
);

/*
GET request
when the user or member got the signin link with the token
a sign in request should always be called with a token
Usage:
member: https://[domain]/signin/[token]
user: https://[domain]/signin/[token]
*/
router.get("/:token", async function (req, res) {
    try {
        /** @type {import("@hubsome/types").Setting} */
        const setting = core.cache.core.get("setting");
        const { issuer, resource, token } = await hook["session/signin/verify"](
            req.sessionID,
            req.params.token
        );
        const target = resource === "user" ? "backend" : "frontend";
        if (target === "frontend" && "guest" in req.session) {
            await database.guest.data.clearBySessionId(req.sessionID);
            delete req.session.guest;
        }
        await session.registry.registerIssuer(
            req.session,
            resource,
            issuer.uuid,
            target
        );
        // redirect to appropriate landingpage
        switch (resource) {
            case "user":
                return res.redirect(`/${setting.core.link.backend.namespace}`);
            default:
                return res.redirect(token.config?.redirect ?? "/");
        }
    } catch (error) {
        return res.render(theme.active.getStatusRenderingView(error.code), {
            status: error
        });
    }
});

export default router;
