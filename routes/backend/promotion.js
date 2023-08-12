// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", function (req, res) {
    res.render("site/promotion/index", {})
})

router.get("/:uuid/edit", async function (req, res, next) {
    const { uuid } = req.params;
    const promotionData = await database.promotion.data.get(uuid);
    const businessAll = await database.business.all.get();
    const divisionAll = await database.division.all.get();
    await database.promotion.shared.extend(promotionData);
    res.render("site/promotion/edit", {
        title: [{
            name: res.locals.terminology.resource.promotion,
            link: "/backend/promotion"
        }, {
            name: "Bearbeiten",
            link: "/backend/promotion"
        }],
        business: businessAll,
        division: divisionAll,
        promotion: promotionData
    })
})


export default router;