/*
built in modules
*/
import express from "express";
const router = express.Router();
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";

router.get("/", function(req, res) {
  res.render("site/business/index", {})
})

router.get("/:uuid/edit", async function(req, res) {
  // get the businessUuid from the url query
  const businessUuid = req.params.uuid;
  // fetch the necessary data from the database
  const advisor = await database.advisor.all.get();
  const businessData = await database.business.data.get(businessUuid);
  const businessMembership = await database.membership.data.get(businessData.membership_uuid);
  const memberData = await database.business.data.getMember(businessUuid);
  const membershipData = await database.membership.all.get();
  const countryData = await database.country.all.get();
  const businessCountry = await database.country.data.get(businessData.country_uuid);
  const businessAdvisor = await database.businessHasResource.advisor.getAdvisor(businessUuid);
  const contactData = await database.businessHasResource.contact.getMember(businessUuid);
  res.render("site/business/edit", {
    title: [{
      name: res.locals.terminology.resource.business,
      link: "/backend/business"
    }, {
      name: "Bearbeiten",
      link: "/backend/business"
    }],
    advisor: advisor,
    business: {
      advisor: businessAdvisor,
      contact: contactData,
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

router.get("/delete", async function(req, res) {
  // get the business uuid from the url query
  let businessUuid = req.query.uuid;
  await database.business.data.remove(businessUuid);
  await database.businessHasResource.advisor.removeBusiness(businessUuid);
  res.redirect("/backend/business");
})

export default router;