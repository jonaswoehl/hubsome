const database = require("../database");
const config = require("../../config");
const file = require("../file");
const helper = require("../helper");
const shared = require("../shared");
const path = require("path");
const engine = require("../engine");

module.exports = async function(socket, sessionData) {
  let member = await database.member.data.get(sessionData.data.member.uuid);
  socket.on("member/config/get", async function() {
    try {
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
}
