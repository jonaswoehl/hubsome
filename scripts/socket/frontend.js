const database = require("../database");
const config = require("../../config");
const file = require("../file");
const helper = require("../helper");
const shared = require("../shared");
const path = require("path");
const engine = require("../engine");

module.exports = async function(socket, sessionData) {
  // generic function that gets the member data from the member object set in the session data on demand
  function getSessionMember() {
    return new Promise(async function(resolve, reject) {
      try {
        let member = await database.member.data.get(sessionData.data.member.uuid);
        resolve(member)
      } catch(error) {
        reject(error)
      }
    })
  }
  // --------------------------------------------------
  // routes
  // --------------------------------------------------
  socket.on("member/config/get", async function() {
    try {
      let member = await getSessionMember();
      let config = await database.member.config.getCustom(member.uuid);
      socket.emit("member/config/get", {
        status: "success",
        config: config
      })
    } catch(error) {
      socket.emit("member/config/get", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("member/config/update", async function(data) {
    try {
      let member = await getSessionMember();
      if (typeof data == "object") {
        await database.member.config.updateCustom(data, member.uuid);
      };
      socket.emit("member/config/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("member/config/update", {
        status: "error",
        error: error
      })
    }
  })
  // --------------------------------------------------
  // addons
  // --------------------------------------------------
  socket.on("addon", async function(data) {
    try {
      let addon = require("../../content/themes/partner.elaskon.de-theme/addons")[data.id];
      let addonData = null;
      let options;
      if ("options" in data) {
        options = data.options
      }
      if (addon) {
        if (data.async) {
          addonData = await addon[data.method](options)
        } else {
          addonData = addon[data.method](options)
        }
      } else {
        throw "addon not found"
      }
      socket.emit("addon", {
        status: "success",
        data: addonData
      })
    } catch(error) {
      socket.emit("addon", {
        status: "error",
        error: error
      })
    }
  })
}
