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
  // api
  let historyApiRequest = await database.history.all.getByResource("api", "request", "day");
  let historyApiRequestLength = sumEventActions(historyApiRequest);
  // ----------
  // growth
  // ----------
  // business
  let historyBusinessCreate = await database.history.all.getByResource("business", "create", "day");
  let historyBusinessCreateLength = sumEventActions(historyBusinessCreate);
  // member
  let historyMemberCreate = await database.history.all.getByResource("member", "create", "day");
  let historyMemberCreateLength = sumEventActions(historyMemberCreate);
  // ----------
  // share
  // ----------
  // share
  let historyShareCreate = await database.history.all.getByResource("share", "create", "day");
  let historyShareCreateLength = sumEventActions(historyShareCreate);
  // file
  let historyFileUpload = await database.history.all.getByResource("file", "upload", "day");
  let historyFileUploadLength = sumEventActions(historyFileUpload);
  // ----------
  // usage
  // ----------
  // user
  let historyUserSignin = await database.history.all.getByResource("user", "signin", "day");
  let historyUserSigninLength = sumEventActions(historyUserSignin);
  // ----------
  // performance
  // ----------
  // generic function that iterates over all dates of a history item and returns the sum of data entries
  function sumEventActions(data) {
    let length = 0;
    Object.entries(data).forEach(function(item) {
      length += item[1].length
    })
    return length;
  }
  res.render("backend/dashboard", {
    title: [{
      name: "Dashboard",
      link: "/backend/dashboard"
    }],
    layout: "backend",
    style: {
      content: {
        header: {
          visible: false
        }
      }
    },
    history: {
      api: {
        request: {
          data: historyApiRequest,
          length: historyApiRequestLength
        },
      },
      business: {
        create: {
          data: historyBusinessCreate,
          length: historyBusinessCreateLength
        }
      },
      file: {
        upload: {
          data: historyFileUpload,
          length: historyFileUploadLength
        }
      },
      member: {
        create: {
          data: historyMemberCreate,
          length: historyShareCreateLength
        }
      },
      share: {
        create: {
          data: historyShareCreate,
          length: historyShareCreateLength
        }
      },
      user: {
        signin: {
          data: historyUserSignin,
          length: historyUserSigninLength
        }
      }
    }
  });
})

module.exports = app;
