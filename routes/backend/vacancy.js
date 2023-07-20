// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", async function (req, res, next) {
    const vacancyAll = await database.vacancy.all.get();
    if (vacancyAll) {
        for (const item of vacancyAll) {
            await database.vacancy.shared.extend(item)
        }
    }
    const businessAll = await database.business.all.get();
    res.render("site/vacancy/index", {
        title: [{
            name: res.locals.terminology.resource.vacancy,
            link: "/backend/vacancy"
        }],
        business: businessAll,
        vacancy: vacancyAll
    })
})

router.get("/:uuid/edit", async function (req, res, next) {
    const { uuid } = req.params;
    const vacancyData = await database.vacancy.data.get(uuid);
    const businessAll = await database.business.all.get();
    const divisionAll = await database.division.all.get();
    await database.vacancy.shared.extend(vacancyData);
    res.render("site/vacancy/edit", {
        title: [{
            name: res.locals.terminology.resource.vacancy,
            link: "/backend/vacancy"
        }, {
            name: "Bearbeiten",
            link: "/backend/vacancy"
        }],
        business: businessAll,
        division: divisionAll,
        vacancy: vacancyData
    })
})


export default router;