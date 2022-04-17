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
  let emailData = await database.email.all.get();
  let emailDataExtended = await extendEmailData(emailData);
  res.render("backend/email/index", {
    layout: "backend",
    title: [{
      name: "E-Mail",
      link: "/backend/email"
    }, {
      name: "Übersicht",
      link: "/backend/email"
    }],
    email: {
      data: emailDataExtended
    }
  })
})

function extendEmailData(emailData) {
  return new Promise(function(resolve, reject) {
    if (emailData.length > 0) {
      let resultArray = [];
      emailData.forEach(async function(emailDataItem, emailDataIndex) {
        emailDataItem.resource = await database.emailHasResource.all.getByEmail(emailDataItem.uuid, null);
        resultArray.push(emailDataItem)
        if (emailDataIndex == emailData.length - 1) {
          resolve(resultArray)
        }
      })
    } else {
      resolve(emailData)
    }
  })
}

app.get("/add", async function(req, res) {
  let advisorData = await database.advisor.all.get();
  let businessData = await database.business.all.get();
  let memberData = await database.member.all.get();
  let membershipData = await database.membership.all.get();
  res.render("backend/email/add", {
    layout: "backend",
    title: [{
      name: "E-Mail",
      link: "/backend/email"
    }, {
      name: "Verfassen",
      link: "/backend/email/add"
    }],
    advisor: advisorData,
    business: businessData,
    member: memberData,
    membership: membershipData
  })
})

app.get("/edit", async function(req, res) {
  let emailUuid = req.query.uuid;
  let emailData = await database.email.data.get(emailUuid);
  emailData.resource = await database.emailHasResource.all.getByEmail(emailUuid, "extended");
  let advisorData = await database.advisor.all.get();
  let businessData = await database.business.all.get();
  let divisionData = await database.division.all.get();
  let memberData = await database.member.all.get();
  let membershipData = await database.membership.all.get();
  let roleData = await database.role.all.get();
  let userData = await database.user.all.get();
  let emailAdvisor = await database.emailHasResource.advisor.getAdvisor(emailUuid);
  let emailBusiness = await database.emailHasResource.business.getBusiness(emailUuid);
  let emailDivision = await database.emailHasResource.division.getDivision(emailUuid);
  let emailMember = await database.emailHasResource.member.getMember(emailUuid);
  let emailMembership = await database.emailHasResource.membership.getMembership(emailUuid);
  let emailRole = await database.emailHasResource.role.getRole(emailUuid);
  let emailUser = await database.emailHasResource.user.getUser(emailUuid);
  res.render("backend/email/edit", {
    layout: "backend",
    title: [{
      name: "E-Mail",
      link: "/backend/email"
    }, {
      name: "Bearbeiten",
      link: "/backend/email"
    }],
    advisor: advisorData,
    business: businessData,
    division: divisionData,
    email: {
      advisor: emailAdvisor,
      buiness: emailBusiness,
      division: emailDivision,
      data: emailData,
      member: emailMember,
      membership: emailMembership,
      role: emailRole,
      user: emailUser
    },
    member: memberData,
    membership: membershipData,
    role: roleData,
    user: userData
  })
})

module.exports = app;
