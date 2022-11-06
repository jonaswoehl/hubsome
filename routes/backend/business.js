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
  // get all businesses
  const businessAll = await database.business.all.get();
  await Promise.all(businessAll.map(async function(businessItem) {
    await database.business.shared.extendResource(businessItem)
  }))
  // initialize the array that will hold the business data and additional information
  let businessAllExtended = await extendBusiness(businessAll);
  function extendBusiness(businessAll) {
    return new Promise(async function(resolve, reject) {
      if (businessAll.length > 0) {
        let resultArray = [];
        // attach additional information to each business
        await Promise.all(businessAll.map(async function(businessItem) {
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
        }));
        resolve(resultArray)
      } else {
        resolve(businessAll)
      }
    })
  }
  // render the overview of the businesses
  res.render("site/business/index", {
    title: [{
      name: res.locals.terminology.resource.business,
      link: "/backend/business"
    }],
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