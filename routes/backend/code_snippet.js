const express = require("express");
var app = express.Router();

// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/backend/dashboard
// --------------------------------------------------
app.get("/", async function(req, res) {
  let codeSnippetAll = await database.codeSnippet.all.get();
  res.render("backend/code_snippet/list", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Code-Fragment",
      link: "/backend/code-snippet"
    }, {
      name: "Übersicht",
      link: "/backend/code-snippet"
    }],
    layout: "backend",
    code_snippet: {
      data: codeSnippetAll
    }
  });
})

app.get("/edit", async function(req, res) {
  let codeSnippetUuid = req.query.uuid;
  let codeSnippetData = await database.codeSnippet.data.get(codeSnippetUuid);
  res.render("backend/code_snippet/edit", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Code-Fragment",
      link: "/backend/code-snippet"
    }, {
      name: "Bearbeiten",
      link: "/backend/code-snippet"
    }],
    layout: "backend",
    code_snippet: {
      data: codeSnippetData
    }
  });
})

app.get("/add", async function(req, res) {
  res.render("backend/code_snippet/add", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Code-Fragment",
      link: "/backend/code-snippet"
    }, {
      name: "Hinzufügen",
      link: "/backend/code-snippet/add"
    }],
    layout: "backend",
  });
})

module.exports = app;
