// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const helper = {
  date: require("../../helper/date.js")
};
const shared = require("../../shared");

function getByResource(resource, event, groupBy) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM history WHERE resource=? AND event=?",
      values: [resource, event]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0 && groupBy !== undefined) {
          switch (groupBy) {
            case "day":
              // initialize the necessary variables
              let dayObject = {};
              function getDaysInMonth(year, month) {
                return new Date(year, month, 0).getDate();
              }
              let currentDate = new Date();
              let currentYear = currentDate.getFullYear();
              let currentMonth = currentDate.getMonth() + 1;
              let currentMonthDayCount = getDaysInMonth(currentYear, currentMonth);
              // write all days of the current month into the object and initialize the array that will hold the events of each day
              for (let i = 0; i < currentMonthDayCount; i++) {
                dayObject[helper.date(currentYear + "-" + currentMonth + "-" + (i + 1), "dd.mm.yyyy")] = [];
              }
              results.forEach(function(resultItem, resultIndex) {
                // construct the string that will be the name of the date
                let dateString = helper.date(resultItem.created_at, "dd.mm.yyyy");
                // push the current history item to the object
                dayObject[dateString].push(resultItem);
                // make sure all entries where processed before resolving
                if (resultIndex == results.length - 1) {
                  resolve(dayObject);
                }
              })
              break;
          }
        } else {
          // when no grouping method was defined
          resolve(results)
        }
      }
    })
  })
}

module.exports = {
  getByResource: getByResource
}
