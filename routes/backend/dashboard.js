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
  let sessionUser = await database.session.all.getResource("user");
  let sessionMember = await database.session.all.getResource("member");
  // api
  let historyApiRequest = await database.history.all.getByResourceAndDate("api", "request", "current_month", "day");
  let historyApiRequestPrevious = await database.history.all.getByResourceAndDate("api", "request", "previous_month", "day");
  let historyApiRequestLength = sumEventActions(historyApiRequest);
  let historyApiRequestLengthPrevious = sumEventActions(historyApiRequestPrevious);
  // ----------
  // growth
  // ----------
  // business
  let historyBusinessCreate = await database.history.all.getByResourceAndDate("business", "create", "current_month", "day");
  let historyBusinessCreatePrevious = await database.history.all.getByResourceAndDate("business", "create", "previous_month", "day");
  let historyBusinessCreateLength = sumEventActions(historyBusinessCreate);
  let historyBusinessCreateLengthPrevious = sumEventActions(historyBusinessCreatePrevious);
  // member
  let historyMemberCreate = await database.history.all.getByResourceAndDate("member", "create", "current_month", "day");
  let historyMemberCreatePrevious = await database.history.all.getByResourceAndDate("member", "create", "previous_month", "day");
  let historyMemberCreateLength = sumEventActions(historyMemberCreate);
  let historyMemberCreateLengthPrevious = sumEventActions(historyMemberCreatePrevious);
  // ----------
  // share
  // ----------
  // share
  let historyShareCreate = await database.history.all.getByResourceAndDate("share", "create", "current_month", "day");
  let historyShareCreatePrevious = await database.history.all.getByResourceAndDate("share", "create", "previous_month", "day");
  let historyShareCreateLength = sumEventActions(historyShareCreate);
  let historyShareCreateLengthPrevious = sumEventActions(historyShareCreatePrevious);
  // file
  let historyFileUpload = await database.history.all.getByResourceAndDate("file", "upload", "current_month", "day");
  let historyFileUploadPrevious = await database.history.all.getByResourceAndDate("file", "upload", "previous_month", "day");
  let historyFileUploadLength = sumEventActions(historyFileUpload);
  let historyFileUploadLengthPrevious = sumEventActions(historyFileUploadPrevious);
  // ----------
  // usage
  // ----------
  // member
  let historyMemberSignin = await database.history.all.getByResourceAndDate("member", "signin", "current_month", "day");
  let historyMemberSigninPrevious = await database.history.all.getByResourceAndDate("member", "signin", "previous_month", "day");
  let historyMemberSigninLength = sumEventActions(historyMemberSignin);
  let historyMemberSigninLengthPrevious = sumEventActions(historyMemberSigninPrevious);
  // user
  let historyUserSignin = await database.history.all.getByResourceAndDate("user", "signin", "current_month", "day");
  let historyUserSigninPrevious = await database.history.all.getByResourceAndDate("user", "signin", "previous_month", "day");
  let historyUserSigninLength = sumEventActions(historyUserSignin);
  let historyUserSigninLengthPrevious = sumEventActions(historyUserSigninPrevious);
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
          previous: historyApiRequestPrevious,
          length: historyApiRequestLength,
          trend: ((historyApiRequestLength / historyApiRequestLengthPrevious * 100) - 100).toFixed(2)
        },
      },
      business: {
        create: {
          data: historyBusinessCreate,
          previous: historyBusinessCreatePrevious,
          length: historyBusinessCreateLength,
          trend: ((historyBusinessCreateLength / historyBusinessCreateLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      file: {
        upload: {
          data: historyFileUpload,
          previous: historyFileUploadPrevious,
          length: historyFileUploadLength,
          trend: ((historyFileUploadLength / historyFileUploadLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      member: {
        create: {
          data: historyMemberCreate,
          previous: historyMemberCreatePrevious,
          length: historyShareCreateLength,
          trend: ((historyShareCreateLength / historyShareCreateLengthPrevious * 100) - 100).toFixed(2)
        },
        signin: {
          data: historyMemberSignin,
          previous: historyMemberSigninPrevious,
          length: historyMemberSigninLength,
          trend: ((historyMemberSigninLength / historyMemberSigninLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      share: {
        create: {
          data: historyShareCreate,
          previous: historyShareCreatePrevious,
          length: historyShareCreateLength,
          trend: ((historyShareCreateLength / historyShareCreateLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      user: {
        signin: {
          data: historyUserSignin,
          previous: historyUserSigninPrevious,
          length: historyUserSigninLength,
          trend: ((historyUserSigninLength / historyUserSigninLengthPrevious * 100) - 100).toFixed(2)
        }
      }
    },
    sign_in: {
      member: sessionMember,
      user: sessionUser
    }
  });
})

module.exports = app;
