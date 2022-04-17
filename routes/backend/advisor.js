/*
built in modules
*/
const express = require("express");
var app = express.Router();
/*
custom modules
*/
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  // retreive the necessary data from the database
  let advisorData = await database.advisor.all.get();
  // render the site
  res.render("backend/advisor/list", {
    title: [{
      name: res.locals.terminology.resource.advisor,
      link: "/backend/advisor"
    }, {
      name: "Übersicht",
      link: "/backend/advisor"
    }],
    layout: "backend",
    advisor: advisorData
  })
});

app.get("/edit", async function(req, res) {
  // get the advisor uuid from the url query
	let advisorUuid = req.query.uuid;
  // retreive the necessary  data from the database
	let advisorData = await database.advisor.data.get(advisorUuid);
  let businessData = await database.business.all.get();
  let divisionData = await database.division.all.get();
  let genderData = await database.gender.all.get();
  let advisorBusiness = await database.business.data.get(advisorData.business_uuid);
  let advisorHasBusiness = await database.businessHasResource.advisor.getBusiness(advisorUuid);
  let advisorDivision = await database.division.data.get(advisorData.division_uuid);
  let advisorGender = await database.gender.data.get(advisorData.gender_uuid);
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
  res.render("backend/advisor/edit", {
    title: [{
      name: res.locals.terminology.resource.advisor,
      link: "/backend/advisor"
    }, {
      name: "Bearbeiten",
      link: "/backend/advisor"
    }],
    layout: "backend",
		advisor: {
      business: advisorBusiness,
      createdBy: createdBy,
			data: advisorData,
      division: advisorDivision,
      gender: advisorGender,
      hasBusiness: advisorHasBusiness,
      updatedBy: updatedBy
		},
    business: businessData,
    division: divisionData,
    gender: genderData
  })
})

app.get("/add", async function(req, res) {
  // retreive the necessary data from the database
  let businessData = await database.business.all.get();
  let divisionData = await database.division.all.get();
  let genderData = await database.gender.all.get();
  // render the site
  res.render("backend/advisor/add", {
    title: [{
      name: res.locals.terminology.resource.advisor,
      link: "/backend/advisor"
    }, {
      name: "Hinzufügen",
      link: "/backend/advisor/add"
    }],
    layout: "backend",
    business: businessData,
    division: divisionData,
    gender: genderData
  })
})

app.get("/delete", async function(req, res) {
  // get the advisor uuid from the url query
  let advisorUuid = req.query.uuid;
  // delete the advisor in all relevant database entries
  await database.advisor.data.remove(advisorUuid);
  await database.businessHasResource.advisor.removeadvisor(advisorUuid);
  // redirect to the advisor list
  res.redirect("/backend/advisor");
})

module.exports = app;
