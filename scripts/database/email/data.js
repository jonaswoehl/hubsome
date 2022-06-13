// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  emailHasResource: require("../email_has_resource"),
  business: require("../business"),
  membership: require("../membership"),
  member: require("../member"),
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

function getRecipient(emailUuid) {
  return new Promise(async function(resolve, reject) {
    let resourceUuid = await database.emailHasResource.all.getByEmail(emailUuid, "list");
    let recipient = [];
    await Promise.all(resourceUuid.map(async function(item) {
      switch(item.resource) {
        case "business":
          recipient.push(await database.member.all.getByBusiness(item.resource_uuid))
          break;
        case "membership":
          let businessByMembership = await database.business.all.getByMembership(item.resource_uuid);
          await Promise.all(businessByMembership.map(async function(businessItem) {
            recipient.push(await database.member.all.getByBusiness(businessItem.uuid))
          }))
          break;
      }
    }))
    if (recipient.length > 0) {
      // flatten the hierarchy of the array since it might be nested
      recipient = recipient.flat()
      // filter the results and return only the unique uuids
      recipientUnique = recipient.filter(function(item, index) {
        return index !== recipient.findIndex(function(self) {
          return item.uuid == self.uuid
        })
      })
      shared.debug("unique recipients", recipientUnique)
      resolve(recipientUnique)
    } else {
      resolve(null)
    }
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
  getRecipient: getRecipient,
  update: update
}
