// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";

router.get("/", async function(req, res) {
  let emailData = await database.email.all.get();
  let emailDataExtended = await extendEmailData(emailData);
  res.render("site/email/index", {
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

router.get("/add", async function(req, res) {
  const advisorData = await database.advisor.all.get();
  const businessData = await database.business.all.get();
  await Promise.all(businessData.map(async function(businessItem) {
    await database.business.shared.extendResource(businessItem)
  }))
  const memberData = await database.member.all.get();
  const membershipData = await database.membership.all.get();
  res.render("site/email/add", {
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

router.get("/:uuid/edit", async function(req, res) {
  const emailUuid = req.params.uuid;
  const emailData = await database.email.data.get(emailUuid);
  const mailboxData = await database.mailbox.all.get();
  emailData.recipient = await database.emailHasResource.all.getByEmail(emailUuid, "extended");
  emailData.mailbox = await database.mailbox.data.get(emailData.mailbox_uuid);
  const advisorData = await database.advisor.all.get();
  const businessData = await database.business.all.get();
  await Promise.all(businessData.map(async function(businessItem) {
    await database.business.shared.extendResource(businessItem)
  }))
  const divisionData = await database.division.all.get();
  const memberData = await database.member.all.get();
  const membershipData = await database.membership.all.get();
  const roleData = await database.role.all.get();
  const userData = await database.user.all.get();
  const emailAdvisor = await database.emailHasResource.advisor.getAdvisor(emailUuid);
  const emailBusiness = await database.emailHasResource.business.getBusiness(emailUuid);
  const emailDivision = await database.emailHasResource.division.getDivision(emailUuid);
  const emailMember = await database.emailHasResource.member.getMember(emailUuid);
  const emailMembership = await database.emailHasResource.membership.getMembership(emailUuid);
  const emailRole = await database.emailHasResource.role.getRole(emailUuid);
  const emailUser = await database.emailHasResource.user.getUser(emailUuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (emailData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(emailData.created_by);
  } else {
    // set the variable type as object
    createdBy = {};
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (emailData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(emailData.updated_by);
  }
  res.render("site/email/edit", {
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

export default router;
