import express from "express";
const router = express.Router();

import * as core from "../../scripts/core/index.js";
import { ContextRequestInformationConnectionInit } from "../../scripts/route/context.js";
import * as database from "../../scripts/database/index.js";
import * as route from "../../scripts/route/index.js";
import * as session from "../../scripts/session/index.js";
import * as shared from "../../scripts/shared/index.js";

import advisorRoute from "./advisor.js";
import apiRoute from "./api.js";
import articleRoute from "./article.js";
import backupRoute from "./backup.js";
import businessRoute from "./business.js";
import cartRoute from "./cart.js";
import chatRoute from "./chat.js";
import cookieRoute from "./cookie.js";
import divisionRoute from "./division.js";
import emailRoute from "./email.js";
import fieldRoute from "./field.js";
import fileRoute from "./file.js";
import localeRoute from "./locale.js";
import memberRoute from "./member.js";
import membershipRoute from "./membership.js";
import navigationRoute from "./navigation.js";
import pageRoute from "./page.js";
import postRoute from "./post.js";
import promotionRoute from "./promotion.js";
import inquiryRoute from "./inquiry.js";
import roleRoute from "./role.js";
import scriptRoute from "./script.js";
import settingRoute from "./setting.js";
import signinRoute from "./signin.js";
import tagRoute from "./tag.js";
import userRoute from "./user.js";
import vacancyRoute from "./vacancy.js";

router.use("/*", function (req, res, next) {
    // initialize the connection object for further access
    res.locals.connection = new ContextRequestInformationConnectionInit(req);
    next();
});

router.use(async function (req, res, next) {
    if (!req.session.signin?.backend && !req.session.guest) {
        const guestData = await database.guest.data.getBySessionId(req.sessionID);
        const guestUuid = guestData?.uuid ?? shared.uuid.create();
        if (!guestData) {
            await database.guest.data.create(null, null, null, null, null, req.sessionID, guestUuid);
        };
        session.registry.registerIssuer(req, "guest", guestUuid, "backend");
    };
    next();
});

// --------------------------------------------------
// check if the user has an active and signed in session
// --------------------------------------------------
router.use(function (req, res, next) {
    // if the user is already signed
    if (!req.session.user && (req.path === "/" || req.path !== "/signin")) {
        // ignore special cases to prevent infinite loops
        // case "/" is when the user filled out the sign in form and was redirected to the email confirmation
        // case "/signin" is when the user comes from the signin email with the signin link
        // redirect to the landing page to enforce the sign in
        return res.redirect("/backend/signin");
    }
    next();
})

router.use(function (req, res, next) {
    session.registry.register(req.sessionID, req.session.issuer.backend.resource, req.session.issuer.backend.uuid);
    next();
})

router.use(function (req, res, next) {
    const contextCached = core.cache.session.get(req.sessionID, "backend", false);
    if (!contextCached || contextCached._clear) {
        route.context.getUser(res.locals, req);
        core.cache.session.set(req.sessionID, structuredClone(res.locals), "backend");
    } else {
        contextCached.connection = res.locals.connection;
        res.locals = contextCached;
    }
    if (res.locals._tmp) {
        delete res.locals._tmp;
    }
    next();
})

// --------------------------------------------------
// dashboard
// --------------------------------------------------
router.get("/", async function (req, res) {
    res.render("site/index", {
        event: await database.event.all.get(),
        session_active: await database.session.all.get()
    });
})

function getDataset(resource, event) {
    return new Promise(async function (resolve, reject) {
        try {
            const data = await database.event.all.getByResourceAndDate(resource, event, "current_month", "day");
            const previous = await database.event.all.getByResourceAndDate(resource, event, "previous_month", "day");
            const length = sumEventActions(data);
            const trend = ((length / sumEventActions(previous) * 100) - 100).toFixed(2);

            function sumEventActions(data) {
                let length = 0;
                Object.entries(data).forEach(function (item) {
                    length += item[1].length
                })
                return length
            }
            resolve({
                data: data,
                previous: previous,
                length: length,
                trend: trend
            })
        } catch (error) {
            reject(error)
        }
    })
}


router.use("/advisor", advisorRoute);
router.use("/article", articleRoute);
router.use("/api", apiRoute);
router.use("/business", businessRoute);
router.use("/backup", backupRoute);
router.use("/cart", cartRoute);
router.use("/chat", chatRoute);
router.use("/cookie", cookieRoute);
router.use("/division", divisionRoute);
router.use("/email", emailRoute);
router.use("/field", fieldRoute);
router.use("/file", fileRoute);
router.use("/locale", localeRoute);
router.use("/member", memberRoute);
router.use("/membership", membershipRoute);
router.use("/navigation", navigationRoute);
router.use("/page", pageRoute);
router.use("/post", postRoute);
router.use("/promotion", promotionRoute);
router.use("/inquiry", inquiryRoute);
router.use("/role", roleRoute);
router.use("/script", scriptRoute);
router.use("/signin", signinRoute);
router.use("/tag", tagRoute);
router.use("/user", userRoute);
router.use("/vacancy", vacancyRoute);
router.use("/setting", settingRoute);

export default router;
export { getDataset }