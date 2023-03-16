import { clearBySession as clearCacheSession } from "../core/cache/session.js"

export default function (req) {
    try {
        if ("signin" in req.session === false) {
            throw "no signed in resource in session"
        }
        if (req.session.signin.frontend === true) {

        }
        const regexBackend = /\/backend/gm;
        const target = regexBackend.test(req.headers.referer) === true ? "backend" : "frontend";
        delete req.session.signin[target];
        switch (target) {
            case "frontend":
                clearCacheSession(req.sessionID);
                break;
        };
        if (Object.keys(req.session.signin).length === 0) {
            req.session.destroy();
        }
        return true
    } catch (error) {
        console.log(error)
        throw error
    }
};
