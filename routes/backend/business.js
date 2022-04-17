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
  // get all businesses
  let businessAll = await database.business.all.get();
  // initialize the array that will hold the business data and additional information
  let businessAllExtended = await extendBusiness();
  function extendBusiness() {
    return new Promise(function(resolve, reject) {
      let resultArray = [];
      // attach additional information to each business
      businessAll.forEach(async function(businessItem, index) {
        // get the amount of members linked to the business
        let businessMemberCount = await database.business.data.getMemberCount(businessItem.uuid);
        // add the count to the original business data object
        businessItem.memberCount = businessMemberCount;
        // get the country information for displaying in the list
        let businessCountry = await database.country.data.get(businessItem.country_uuid);
        // add the country information to the original business data object
        businessItem.country = businessCountry;
        // push the modified object to the array
        resultArray.push(businessItem);
        if (index == businessAll.length - 1) {
          resolve(resultArray)
        }
      });
    })
  }
  // render the overview of the businesses
  res.render("backend/business/list", {
    title: [{
      name: res.locals.terminology.resource.business,
      link: "/backend/business"
    }, {
      name: "Übersicht",
      link: "/backend/business"
    }],
    layout: "backend",
    business: businessAllExtended,
    fileType: [{
      uuid: "xlsx",
      name: "Excel"
    }, {
      uuid: "csv",
      name: "CSV"
    }]
  })
})

app.get("/edit", async function(req, res) {
  // get the businessUuid from the url query
  let businessUuid = req.query.uuid;
  // fetch the necessary data from the database
  let advisor = await database.advisor.all.get();
  let businessData = await database.business.data.get(businessUuid);
  let businessMembership = await database.membership.data.get(businessData.membership_uuid);
  let memberData = await database.business.data.getMember(businessUuid);
  let membershipData = await database.membership.all.get();
  let countryData = await database.country.all.get();
  let businessCountry = await database.country.data.get(businessData.country_uuid);
  let businessAdvisor = await database.businessHasResource.advisor.getAdvisor(businessUuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (businessData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(businessData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (businessData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(businessData.updated_by);
  }
  res.render("backend/business/edit", {
    title: [{
      name: res.locals.terminology.resource.business,
      link: "/backend/business"
    }, {
      name: "Bearbeiten",
      link: "/backend/business"
    }],
    layout: "backend",
    advisor: advisor,
    business: {
      advisor: businessAdvisor,
      country: businessCountry,
      createdBy: createdBy,
      data: businessData,
      member: memberData,
      membership: businessMembership,
      updatedBy: updatedBy
    },
    country: countryData,
    membership: membershipData
  })
})

app.get("/add", async function(req, res) {
  let countryData = await database.country.all.get();
  // get all available memberships
  let membershipData = await database.membership.all.get();
  res.render("backend/business/add", {
    title: [{
      name: res.locals.terminology.resource.business,
      link: "/backend/business"
    }, {
      name: "Hinzufügen",
      link: "/backend/business/add"
    }],
    layout: "backend",
    country: countryData,
    membership: membershipData
  })
})

app.get("/delete", async function(req, res) {
  // get the business uuid from the url query
  let businessUuid = req.query.uuid;
  await database.business.data.remove(businessUuid);
  await database.businessHasResource.advisor.removeBusiness(businessUuid);
  res.redirect("/backend/business");
})

module.exports = app;
