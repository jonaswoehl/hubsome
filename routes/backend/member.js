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
  // get all registered members
  const memberAll = await database.member.all.get();
  if (memberAll !== null) {
    await Promise.all(memberAll.map(async function(memberItem) {
      await database.member.shared.extend(memberItem)
    }))
  }
  const genderAll = await database.gender.all.get();
  const businessAll = await database.business.all.get();
  if (businessAll !== null) {
    await Promise.all(businessAll.map(async function(businessItem) {
      await database.business.shared.extendResource(businessItem)
    }))    
  }
  // render the site
  res.render("site/member/index", {
    title: [{
      name: res.locals.terminology.resource.member,
      link: "/backend/member"
    }],
    member: memberAll,
    gender: genderAll,
    business: businessAll
  })
})

/*
setup of further routes
*/
router.get("/:uuid/edit", async function (req, res) {
  // get the uuid from the query paramter in the request url
  const memberUuid = req.params.uuid;
  // fetch the needed data from the database
  const memberData = await database.member.data.get(memberUuid);
  memberData.business = await database.business.data.get(memberData.business_uuid);
  memberData.history = await database.history.data.getByResource("member", memberUuid);
  const businessData = await database.business.all.get();
  if (businessData !== null) {
    await Promise.all(businessData.map(async function(businessItem) {
      await database.business.shared.extendResource(businessItem)
    }))    
  }
  memberData.membership = await database.membership.data.get(memberData.membership_uuid);
  const membershipData = await database.membership.all.get();
  const genderData = await database.gender.all.get();
  memberData.gender = await database.gender.data.get(memberData.gender_uuid);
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
  res.render("site/member/edit", {
    title: [{
      name: res.locals.terminology.resource.member,
      link: "/backend/member"
    }, {
      name: "Bearbeiten",
      link: "/backend/member"
    }],
    business: businessData,
    gender: genderData,
    member: memberData,
    membership: membershipData
  })
});

router.get("/delete", async function(req, res) {
  let memberUuid = req.query.uuid;
  await database.member.data.remove(memberUuid);
  res.redirect("/backend/member")
})

export default router;
