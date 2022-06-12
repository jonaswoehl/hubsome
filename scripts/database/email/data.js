// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function create(emailUuid, subject, html, css, text, mailboxUuid, status, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid;
    if (emailUuid) {
      uuid = emailUuid;
    } else {
      uuid = shared.uuid.create();
    }
    database.setup.connection.query({
      sql: "INSERT INTO email (uuid, subject, html, css, text, mailbox_uuid, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, subject, html, css, text, mailboxUuid, status, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("email", uuid, "create");
        resolve();
      }
    })
  })
}

function get(emailUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM email WHERE uuid=?",
      values: [emailUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function update(data) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE email SET subject=?, html=?, css=?, text=?, mailbox_uuid=?, status=?, updated_by=? WHERE uuid=?",
      values: [data.subject, data.html, data.css, data.text, data.mailbox_uuid, data.status, data.user_uuid, data.email_uuid]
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
  update: update
}
