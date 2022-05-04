/*
converts a timestamp from the database to a string
usage:
  {{date [databaseTimestamp] [format]}}
*/
const shared = require("../shared");

module.exports = function(databaseDate, format) {
  // convert to date object
  let date = new Date(databaseDate);
  // extract the individual information
  let year = date.getFullYear();
  let month = ("0" + (date.getMonth() + 1)).slice(-2);
  let day = ("0" + date.getDate()).slice(-2);
  let hour = ("0" + date.getHours()).slice(-2);
  let minute = ("0" + date.getMinutes()).slice(-2);
  let second = ("0" + date.getSeconds()).slice(-2);

  switch (format) {
    case "dd.mm.yyyy":
      return day + "." + month + "." + year;
    case "dd.mm.yyyy hh.mm":
      return day + "." + month + "." + year + " " + hour + ":" + minute;
    case "yy-mm-dd_hh-mm-ss":
      return year + "-" + month + "-" + day + "_" + hour + "-" + minute + "-" + second;
    case "hh-mm-ss":
      return hour + "-" + minute + "-" + second;
    case "hh:mm:ss":
      return hour + ":" + minute + ":" + second;
    case "hh-mm":
      return hour + "-" + minute;
    case "hh:mm":
      return hour + ":" + minute;
    default:
      return day + "." + month + "." + year + ", " + hour + ":" + minute + ":" + second;
  }
}
