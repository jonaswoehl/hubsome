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
  let userAll = await database.user.all.get();
    // initialize the array that will hold the user and its additional information
  let userAllExtended = [];
  userAll.forEach(async function(userItem) {
    // get the role information for a single user
    let userRole = await database.role.data.get(userItem.role_uuid);
    // add the additional information to the user object
    userItem.roleData = userRole;
    // push the modified user object to the new array so the data can be accessed in the template
    userAllExtended.push(userItem);
  })
  // render the site
  res.render("backend/user/list", {
    title: [{
      name: res.locals.terminology.resource.user,
      link: "/backend/user"
    }, {
      name: "Übersicht",
      link: "/backend/user"
    }],
    layout: "backend",
    user: userAllExtended
  })
});

app.get("/edit", async function(req, res) {
  // get the uuid from the query paramter in the request url
  let userUuid = req.query.uuid;
  // fetch the needed data from the database
  let genderData = await database.gender.all.get();
  let roleData = await database.role.all.get();
  let userData = await database.user.data.get(userUuid);
  let userGender = await database.gender.data.get(userData.gender_uuid);
  let userRole = await database.role.data.get(userData.role_uuid);
  let userHistory = await database.history.data.getByResource("user", userUuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (userData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(userData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (userData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(userData.updated_by);
  }
  // render the site
  res.render("backend/user/edit", {
    title: [{
      name: res.locals.terminology.resource.user,
      link: "/backend/user"
    }, {
      name: "Bearbeiten",
      link: "/backend/user"
    }],
    layout: "backend",
    gender: genderData,
    role: roleData,
    user: {
      createdBy: createdBy,
      data: userData,
      gender: userGender,
      history: userHistory,
      role: userRole,
      updatedBy: updatedBy
    }
  })
});

app.get("/add", async function(req, res) {
  // fetch the necessary data for the select inputs
  let genderData = await database.gender.all.get();
  let roleData = await database.role.all.get();
  res.render("backend/user/add", {
    title: [{
      name: res.locals.terminology.resource.user,
      link: "/backend/user"
    }, {
      name: "Hinzufügen",
      link: "/backend/user/add"
    }],
    layout: "backend",
    gender: genderData,
    role: roleData
  })
})

app.get("/delete", async function(req, res) {
  let userUuid = req.query.uuid;
  await database.user.data.remove(userUuid);
  res.redirect("/backend/user")
})

module.exports = app;
