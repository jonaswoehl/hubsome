import date from "../helper/date.js";
const helper = {
  date: date
};
import debug from "./debug.js";

function group(results, groupBy) {
  switch (groupBy) {
    case "day":
      // initialize the necessary variables
      let dayObject = {};
      function getDaysInMonth(year, month) {
        return new Date(year, month, 0).getDate();
      }
      // extract the first entry of the results and set it as the basis for the sorting
      let rootDate = new Date(results[0].created_at);
      let rootYear = rootDate.getFullYear();
      let rootMonth = rootDate.getMonth() + 1;
      let rootMonthDayCount = getDaysInMonth(rootYear, rootMonth);
      // write all days of the current month into the object and initialize the array that will hold the events of each day
      for (let i = 0; i < rootMonthDayCount; i++) {
        dayObject[helper.date(rootYear + "-" + rootMonth + "-" + (i + 1), "yyyy-mm-dd")] = [];
      }
      results.forEach(function(resultItem, resultIndex) {
        // construct the string that will be the name of the date
        let dateString = helper.date(resultItem.created_at, "yyyy-mm-dd");
        if (dayObject[dateString]) {
          // push the current history item to the object
          dayObject[dateString].push(resultItem);
        }
      })
      return dayObject;
      break;
  }
}

export {group as group};
