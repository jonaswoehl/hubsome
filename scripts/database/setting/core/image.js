// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";

class Init {
  constructor() {
    this.size = [{
      name: "s",
      width: 200,
      height: null
    }, {
      name: "m",
      width: 800,
      height: null
    }, {
      name: "l",
      width: 2000,
      height: null
    }];
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["core", "image"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].data))
      }
    })
  })
}

function getSize() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["core", "image"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let imageSetting = JSON.parse(results[0].data);
        resolve(imageSetting.size);
      }
    })
  })
}

function update(data) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
      values: [JSON.stringify(data), "core", "image"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateSize(data) {
  return new Promise(async function(resolve, reject) {
    try {
      let imageData = await get();
      imageData.size = data;
      await update(imageData);
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}

export {
  Init, 
  get,
  getSize, 
  updateSize
};