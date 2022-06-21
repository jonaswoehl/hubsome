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
  let roleAll = await database.role.all.get();
  let roleAllExtended = await extendRole();
  function extendRole() {
    return new Promise(function(resolve, reject) {
      let resultArray = [];
      roleAll.forEach(async function(roleItem, index) {
        let roleUserCount = await database.role.data.getUserCount(roleItem.uuid);
        roleItem.userCount = roleUserCount;
        // push the modified object to the array
        resultArray.push(roleItem);
        // resolve if all items where processed
        if (index == roleAll.length - 1) {
          resolve(resultArray)
        }
      })
    })
  }
  res.render("backend/role/index", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.role,
      link: "/backend/role"
    }],
    role: {
      data: roleAllExtended
    }
  })
})

router.get("/add", async function(req, res) {
  let componentData = await database.component.all.get();
  res.render("backend/role/add", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.role,
      link: "/backend/role"
    }, {
      name: "Hinzufügen",
      link: "/backend/role/add"
    }],
    component: componentData
  })
})

router.get("/:uuid/edit", async function(req, res) {
  let roleUuid = req.params.uuid;
  let roleData = await database.role.data.get(roleUuid);
  let roleUser = await database.role.data.getUser(roleUuid);
  let roleComponent = await database.roleHasResource.component.getComponent(roleUuid);
  let componentData = await database.component.all.get();
  res.render("backend/role/edit", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.role,
      link: "/backend/role"
    }, {
      name: "Bearbeiten",
      link: "/backend/role"
    }],
    component: componentData,
    role: {
      component: roleComponent,
      data: roleData,
      user: roleUser
    }
  })
})

export default router;
