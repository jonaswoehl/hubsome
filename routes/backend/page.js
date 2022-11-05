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
import * as file from "../../scripts/file/index.js";
import * as route from "../../scripts/route/index.js";

router.get("/", async function(req, res) {
  // retreive the required information from the database
  const pageData = await database.page.all.get();
  await Promise.all(pageData.map(async function(pageItem) {
    pageItem.division = await database.pageHasResource.division.getDivision(pageItem.uuid);
    pageItem.file = await database.pageHasResource.file.getFile(pageItem.uuid);
    pageItem.membership = await database.pageHasResource.membership.getMembership(pageItem.uuid);
    pageItem.role = await database.pageHasResource.role.getRole(pageItem.uuid);
    pageItem.tag = await database.pageHasResource.tag.getTag(pageItem.uuid);
    pageItem.url = route.site.getUrl(pageItem);
    await database.page.shared.extend(pageItem);
  }))
  const collection = [];
  pageData.forEach(function(page) {
    // get only the collection slug for grouping pages by their collection
    const collectionMatch = page.url.match(/\/.*\/.*\//g);
    let collectionSlug = "";
    // make sure that a collection was found before overwriting the empty collectionSlug variable
    if (collectionMatch !== null && collectionMatch.length > 0) {
      collectionSlug = collectionMatch[0]
    }
    // ----------
    // sort the pages by collection
    // ----------
    // check if the collection is already present in the collection array
    if (collection.some(function(item) {
      return item.collection == collectionSlug
    })) {
      // get the index of the collection inside the collection array
      let index = collection.findIndex(function(test) {
        return test.collection == collectionSlug
      });
      // add the current page item to the proper collection inside the array
      collection[index].page.push(page)
    } else {
      // if the collection is not yet in the collection array, create it
      collection.push({
        collection: collectionSlug,
        page: [page]
      })
    }
  })
  // sort the collections array alphabetically by the collection name
  collection.sort(function(a, b) {
    return a.collection.localeCompare(b.collection)
  })
  const linkRoot = await database.setting.core.link.getRoot();
  // render the site
  res.render("site/page/index", {
    title: [{
      name: "Seite",
      link: "/backend/page"
    }],
    collection: collection,
    page: {
      data: pageData
    },
    link: {
      root: linkRoot
    }
  })
})

router.get("/:uuid/edit", async function(req, res) {
  let pageUuid = req.params.uuid;
  // retreive the required information from the database
  let pageData = await database.page.data.get(pageUuid);

  pageData.division = await database.pageHasResource.division.getDivision(pageData.uuid);
  pageData.file = await database.pageHasResource.file.getFile(pageData.uuid);
  pageData.membership = await database.pageHasResource.membership.getMembership(pageData.uuid);
  pageData.role = await database.pageHasResource.role.getRole(pageData.uuid);
  pageData.tag = await database.pageHasResource.tag.getTag(pageData.uuid);
  pageData.url = route.site.getUrl(pageData);
  await database.page.shared.extend(pageData);
  let membershipData = await database.membership.all.get();
  let pageMembership = await database.pageHasResource.membership.getMembership(pageUuid);
  let divisionData = await database.division.all.get();
  let pageDivsion = await database.pageHasResource.division.getDivision(pageUuid);
  let roleData = await database.role.all.get();
  let pageRole = await database.pageHasResource.role.getRole(pageUuid);
  let pageTag = await database.pageHasResource.tag.getTag(pageUuid);
  let tagData = await database.tag.all.getInternal();
  let pathData = await database.file.all.getByPath(file.utility.createMediaPathRelative("page", pageUuid, "custom"));
  let resource = [{
    uuid: "advisor",
    name: res.locals.terminology.resource.advisor
  }, {
    uuid: "member",
    name: res.locals.terminology.resource.member
  }, {
    uuid: "user",
    name: res.locals.terminology.resource.user
  }];
  // render the site
  res.render("site/page/edit", {
    title: [{
      name: "Seite",
      link: "/backend/page"
    }, {
      name: "Bearbeiten",
      link: "/backend/page"
    }],
    page: {
      data: pageData,
      division: pageDivsion,
      membership: pageMembership,
      role: pageRole,
      tag: pageTag
    },
    file: {
      path: {
        data: pathData
      },
      view: {
        hidden: {
          size: true,
          sidebar: true,
          updated_at: true
        }
      }
    },
    membership: membershipData,
    division: divisionData,
    role: roleData,
    tag: tagData,
    resource: resource
  })
})

export default router;
