/*
built in modules
*/
import express from "express";
const router = express.Router();
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";

router.get("/", async function(req, res) {
  // retreive the necessary data from the database
  const advisorData = await database.advisor.all.get();
  // retreive the necessary data from the database
  const businessAll = await database.business.all.get();
  if (businessAll !== null) {
    await businessAll.map(async function(businessItem) {
      await database.business.shared.extendResource(businessItem)
    })    
  }
  const divisionAll = await database.division.all.get();
  const genderAll = await database.gender.all.get();
  // render the site
  res.render("site/advisor/index", {
    title: [{
      name: res.locals.terminology.resource.advisor,
      link: "/backend/advisor"
    }],
    advisor: advisorData,
    business: businessAll,
    division: divisionAll,
    gender: genderAll
  })
});

router.get("/:uuid/edit", async function(req, res) {
  // get the advisor uuid from the url query
	const advisorUuid = req.params.uuid;
  // retreive the necessary  data from the database
	const advisorData = await database.advisor.data.get(advisorUuid);
  await database.advisor.shared.extend(advisorData);
  database.field.shared.markField("advisor", advisorData)
  const businessData = await database.business.all.get();
  if (businessData !== null) {
    for (const item of businessData) {
      await database.business.shared.extendResource(item);
    } 
  }
  const divisionData = await database.division.all.get();
  const genderData = await database.gender.all.get();
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (advisorData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(advisorData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (advisorData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(advisorData.updated_by);
  }
  // render the site
  res.render("site/advisor/edit", {
    title: [{
      name: res.locals.terminology.resource.advisor,
      link: "/backend/advisor"
    }, {
      name: "Bearbeiten",
      link: "/backend/advisor"
    }],
		advisor: advisorData,
    business: businessData,
    division: divisionData,
    gender: genderData,
    field: await database.field.all.getByResource("advisor")
  })
})


router.get("/delete", async function(req, res) {
  // get the advisor uuid from the url query
  let advisorUuid = req.query.uuid;
  // delete the advisor in all relevant database entries
  await database.advisor.data.remove(advisorUuid);
  await database.businessHasResource.advisor.removeAdvisor(advisorUuid);
  // redirect to the advisor list
  res.redirect("/backend/advisor");
})

export default router;