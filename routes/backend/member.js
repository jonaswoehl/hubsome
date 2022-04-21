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
  // get all registered members
  let memberAll = await database.member.all.get();
  // initialize the array that will hold the member and its business information
  let memberAllExtended = await extendMember();
  function extendMember() {
    return new Promise(function(resolve, reject) {
      let resultArray = [];
      // attach the business information to each member so it can be displayed in the list
      memberAll.forEach(async function(memberItem, index) {
        // get the business information for a single member
        let memberBusiness = await database.business.data.get(memberItem.business_uuid);
        // get the membership information for a single member
        let memberMembership = await database.membership.data.get(memberItem.membership_uuid);
        // add the additional information to the member object
        memberItem.businessData = memberBusiness;
        memberItem.membershipData = memberMembership;
        // push the modified member object to the new array so the data can be accessed in the template
        resultArray.push(memberItem);
        if (index == memberAll.length - 1) {
          resolve(resultArray)
        }
      });
    })
  }
  // render the site
  res.render("backend/member/list", {
    title: [{
      name: res.locals.terminology.resource.member,
      link: "/backend/member"
    }, {
      name: "Übersicht",
      link: "/backend/member"
    }],
    layout: "backend",
    member: memberAllExtended
  })
})

/*
setup of further routes
*/
app.get("/edit", async function (req, res) {
  // get the uuid from the query paramter in the request url
  let memberUuid = req.query.uuid;
  // fetch the needed data from the database
  let memberData = await database.member.data.get(memberUuid);
  let memberHistory = await database.history.data.getByResource("member", memberUuid);
  let memberBusiness = await database.business.data.get(memberData.business_uuid);
  let businessData = await database.business.all.get();
  let memberMembership = await database.membership.data.get(memberData.membership_uuid);
  let membershipData = await database.membership.all.get();
  let genderData = await database.gender.all.get();
  let memberGender = await database.gender.data.get(memberData.gender_uuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (memberData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(memberData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (memberData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(memberData.updated_by);
  }
  // render the site
  res.render("backend/member/edit", {
    layout: "backend",
    title: [{
      name: res.locals.terminology.resource.member,
      link: "/backend/member"
    }, {
      name: "Bearbeiten",
      link: "/backend/member"
    }],
    business: businessData,
    gender: genderData,
    member: {
      business: memberBusiness,
      createdBy: createdBy,
      data: memberData,
      gender: memberGender,
      history: memberHistory,
      membership: memberMembership,
      updatedBy: updatedBy
    },
    membership: membershipData
  })
});

app.get("/add", async function(req, res) {
  let businessData = await database.business.all.get();
  // get all available memberships
  let membershipData = await database.membership.all.get();
  let genderData = await database.gender.all.get();
  // render the site
  res.render("backend/member/add", {
    layout: "backend",
    title: [{
      name: res.locals.terminology.resource.member,
      link: "/backend/member"
    }, {
      name: "Hinzufügen",
      link: "/backend/member/add"
    }],
    business: businessData,
    gender: genderData,
    membership: membershipData
  })
})

app.get("/delete", async function(req, res) {
  let memberUuid = req.query.uuid;
  await database.member.data.remove(memberUuid);
  res.redirect("/backend/member")
})

module.exports = app;
