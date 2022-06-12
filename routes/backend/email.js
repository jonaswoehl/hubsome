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
    title: [{
      name: "E-Mail",
      link: "/backend/email"
    }],
    email: {
      data: emailDataExtended
    }
  })
})

function extendEmailData(emailData) {
  return new Promise(async function(resolve, reject) {
    if (emailData.length > 0) {
      let resultArray = [];
      await Promise.all(emailData.map(async function(emailDataItem) {
        emailDataItem.recipient = await database.emailHasResource.all.getByEmail(emailDataItem.uuid, null);
        resultArray.push(emailDataItem);
      }))
      resolve(resultArray)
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

app.get("/:uuid/edit", async function(req, res) {
  let emailUuid = req.params.uuid;
  let emailData = await database.email.data.get(emailUuid);
  let mailboxData = await database.mailbox.all.get();
  emailData.recipient = await database.emailHasResource.all.getByEmail(emailUuid, "extended");
  emailData.mailbox = await database.mailbox.data.get(emailData.mailbox_uuid);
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
  let emailAccount = await database.setting.core.email.get();
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (emailData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(emailData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (emailData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(emailData.updated_by);
  }
  res.render("backend/email/edit", {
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
      user: emailUser,
      created_by: createdBy,
      updated_by: updatedBy
    },
    mailbox: mailboxData,
    member: memberData,
    membership: membershipData,
    role: roleData,
    user: userData
  })
})

module.exports = app;
