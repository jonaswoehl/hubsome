/*
built in modules
*/
import express from "express";
const router = express.Router();
/*
custom modules
*/
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";

router.get("/", async function(req, res) {
  // retreive the necessary data from the database
  let userAll = await database.user.all.get();
    // initialize the array that will hold the user and its additional information
  let userAllExtended = await extendUser(userAll);
  function extendUser(userAll) {
    return new Promise(async function(resolve, reject) {
      if (userAll.length > 0) {
        let resultArray = [];
        await Promise.all(userAll.map(async function(userItem) {
          // get the role information for a single user
          let userRole = await database.role.data.get(userItem.role_uuid);
          // add the additional information to the user object
          userItem.roleData = userRole;
          // push the modified user object to the new array so the data can be accessed in the template
          resultArray.push(userItem);
        }))
        resolve(resultArray)
      } else {
        resolve(userAll)
      }
    })
  }

  // fetch the necessary data for the select inputs
  let genderAll = await database.gender.all.get();
  let roleAll = await database.role.all.get();
  // render the site
  res.render("site/user/index", {
    title: [{
      name: res.locals.terminology.resource.user,
      link: "/backend/user"
    }],
    user: userAllExtended,
    gender: genderAll,
    role: roleAll
  })
});

router.get("/:uuid/edit", async function(req, res) {
  // get the uuid from the query paramter in the request url
  const userUuid = req.params.uuid;
  // fetch the needed data from the database
  const genderData = await database.gender.all.get();
  const businessData = await database.business.all.get();
  if (businessData !== null) {
    for (const businessItem of businessData) {
      await database.business.shared.extendResource(businessItem)
    }
  }
  const roleData = await database.role.all.get();
  const userData = await database.user.data.get(userUuid);
  const userGender = await database.gender.data.get(userData.gender_uuid);
  const userBusiness = await database.business.data.get(userData.business_uuid);
  const userRole = await database.role.data.get(userData.role_uuid);
  const userHistory = await database.event.data.getByResource("user", userUuid);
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
  res.render("site/user/edit", {
    title: [{
      name: res.locals.terminology.resource.user,
      link: "/backend/user"
    }, {
      name: "Bearbeiten",
      link: "/backend/user"
    }],
    gender: genderData,
    role: roleData,
    user: {
      business: userBusiness,
      createdBy: createdBy,
      data: userData,
      gender: userGender,
      event: userHistory,
      role: userRole,
      updatedBy: updatedBy
    },
    business: businessData
  })
});

router.get("/delete", async function(req, res) {
  let userUuid = req.query.uuid;
  await database.user.data.remove(userUuid);
  res.redirect("/backend/user")
})

export default router;
