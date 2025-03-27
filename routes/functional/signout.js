/*
built in modules
*/
import express from "express";
const router = express.Router();
/*
custom modules
*/
import * as session from "../../scripts/session/index.js";

/*
POST request
handling of sign out requests
differentiating between frontend and backend is not necessary since member or user data will be cleared from the session
usage in html forms:
  <form action="/signout" method="post"></form>
*/
router.get("/", async function (req, res) {
    // destroy the session of the member
    await session.registry.deregister(req);
    // redirect to the landing page for logging in again
    res.redirect("/");
});

export default router;
