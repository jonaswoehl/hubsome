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
const file = require("../../scripts/file");

app.get("/", async function(req, res) {
  // retreive the required information from the database
  let pageData = await database.page.all.get();
  // render the site
  res.render("backend/page/list", {
    title: [{
      name: "Seite",
      link: "/backend/page"
    }, {
      name: "Übersicht",
      link: "/backend/page"
    }],
    page: {
      data: pageData
    }
  })
})

app.get("/add", async function(req, res) {
  let membershipData = await database.membership.all.get();
  let tagData = await database.tag.all.getInternal();
  res.render("backend/page/add", {
    layout: "backend",
    title: [{
      name: "Seite",
      link: "/backend/page"
    }, {
      name: "Hinzufügen",
      link: "/backend/page/add"
    }],
    membership: membershipData,
    tag: tagData
  })
})

app.get("/edit", async function(req, res) {
  let pageUuid = req.query.uuid;
  // retreive the required information from the database
  let pageData = await database.page.data.get(pageUuid);
  let membershipData = await database.membership.all.get();
  let pageMembership = await database.pageHasResource.membership.getMembership(pageUuid);
  let pageTag = await database.pageHasResource.tag.getTag(pageUuid);
  let tagData = await database.tag.all.getInternal();
  let pathData = await database.file.all.getByPath(file.utility.createMediaPathRelative("page", pageUuid, "custom"));
  // render the site
  res.render("backend/page/edit", {
    title: [{
      name: "Seite",
      link: "/backend/page"
    }, {
      name: "Bearbeiten",
      link: "/backend/page"
    }],
    page: {
      data: pageData,
      membership: pageMembership,
      tag: pageTag
    },
    file: {
      path: {
        data: pathData
      },
      view: {
        hidden: {
          select: true,
          sidebar: true,
          updated_at: true
        }
      }
    },
    membership: membershipData,
    tag: tagData
  })
})

module.exports = app;
