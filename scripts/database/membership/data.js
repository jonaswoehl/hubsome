/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function create(code, name, descriptionExternal, descriptionInternal, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO membership (uuid, code, name, description_external, description_internal, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      values: [uuid, code, name, descriptionExternal, descriptionInternal, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("membership", uuid, "create");
        resolve();
      }
    })
  })
}

/*
get an array of all registered businesses
Usage:
  database.membership.data.getAll();
*/
function get(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM membership WHERE uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getBusiness(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM business WHERE membership_uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getBusinessCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM business WHERE membership_uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getMemberCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM member WHERE membership_uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getPageCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM page_has_resource WHERE resource=? AND resource_uuid=?",
      values: ["membership", membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getPostCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM post_has_resource WHERE resource=? AND resource_uuid=?",
      values: ["membership", membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function update(membershipUuid, code, name, descriptionExternal, descriptionInternal, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE membership SET code=?, name=?, description_external=?, description_internal=?, updated_by=? WHERE uuid=?",
      values: [code, name, descriptionExternal, descriptionInternal, userUuid, membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

module.exports = {
  create: create,
  get: get,
  getBusiness: getBusiness,
  getBusinessCount: getBusinessCount,
  getMemberCount: getMemberCount,
  getPageCount: getPageCount,
  getPostCount: getPostCount,
  update: update
}
