/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

/*
searches the members table for the given email address
returns a boolean as result wether the address was found or not
*/
function verify(email) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM member WHERE email=? LIMIT 1",
      values: [email]
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        // check the result of the query and return if the email address was valid
        if (typeof results !== "undefined" && results.length > 0) {
          // return true if the results array size is at least one (it can be just one since the email is a unique key)
          resolve(true);
        } else {
          // return false if no matching email adress was found
          resolve(false);
        }
      }
    })
  })
}

module.exports = {
  verify: verify
}
