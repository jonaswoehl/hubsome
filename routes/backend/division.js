// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  let divisionAll = await database.division.all.get();
  let divisionAllExtended = await extendDivision();
  function extendDivision() {
    return new Promise(function(resolve, reject) {
      let resultArray = [];
      divisionAll.forEach(async function(divisionItem, index) {
        let divisionAdvisorCount = await database.division.data.getAdvisorCount(divisionItem.uuid);
        divisionItem.advisorCount = divisionAdvisorCount;
        // push the modified object to the array
        resultArray.push(divisionItem);
        // resolve if all items where processed
        if (index == divisionAll.length - 1) {
          resolve(resultArray)
        }
      })
    })
  }
  res.render("backend/division/list", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.division,
      link: "/backend/division"
    }, {
      name: "Übersicht",
      link: "/backend/division"
    }],
    division: {
      data: divisionAllExtended
    }
  })
})

app.get("/edit", async function(req, res) {
  let divisionUuid = req.query.uuid;
  let divisionData = await database.division.data.get(divisionUuid);
  let divisionAdvisor = await database.division.data.getAdvisor(divisionUuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  if (divisionData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(divisionData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (divisionData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(divisionData.updated_by);
  }
  res.render("backend/division/edit", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.division,
      link: "/backend/division"
    }, {
      name: "Bearbeiten",
      link: "/backend/division"
    }],
    division: {
      advisor: divisionAdvisor,
      created_by: createdBy,
      data: divisionData,
      updated_by: updatedBy
    }
  })
})

app.get("/add", async function(req, res) {
  res.render("backend/division/add", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.division,
      link: "/backend/division"
    }, {
      name: "Hinzufügen",
      link: "/backend/division/add"
    }],
  })
})

module.exports = app;
