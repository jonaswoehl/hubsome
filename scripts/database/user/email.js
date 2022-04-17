/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

/*
searches the user table for the given email address
returns a boolean as result wether the address was found or not
*/
function verify(userEmail) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM user WHERE email=? LIMIT 1",
      values: [userEmail]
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
