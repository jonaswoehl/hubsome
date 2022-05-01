const helper = {
  date: require("../helper/date.js")
};

function group(results, groupBy) {
  return new Promise(function(resolve, reject) {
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
          if (dayObject[dateString]) {
            // push the current history item to the object
            dayObject[dateString].push(resultItem);
          }
          // make sure all entries where processed before resolving
          if (resultIndex == results.length - 1) {
            resolve(dayObject);
          }
        })
        break;
    }
  })
}

module.exports = {
  group: group
}
