/*
converts a timestamp from the database to a string
usage:
  {{date [databaseTimestamp] [format]}}
*/

export default function(databaseDate, format, options) {
  try {
    // convert to date object
    let date;
    switch (typeof databaseDate) {
      case "string":
        switch (databaseDate) {
          case "now":
            date = new Date();
            break;
          case "month":
            const monthDate = new Date(options.hash.year, parseInt(options.hash.month) - 1, "01");
            const monthCurrentDayCount = new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 0).getDate();
            const resultArray = [];
            let i = 1;
            while (i <= monthCurrentDayCount) {
              resultArray.push(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, i))
              i++;
            }
            return resultArray;
          default:
            date = new Date(databaseDate);
            break;
        };
        break;
      case "object":
        date = new Date(databaseDate);
        break;
      case "undefined":
        throw "invalid input"
    }
    // extract the individual information
    let year = date.getFullYear();
    let month = ("0" + (date.getMonth() + 1)).slice(-2);
    let day = ("0" + date.getDate()).slice(-2);
    let hour = ("0" + date.getHours()).slice(-2);
    let minute = ("0" + date.getMinutes()).slice(-2);
    let second = ("0" + date.getSeconds()).slice(-2);

    switch (format) {
      case "dd":
        return day;
      case "dd.mm.":
        return `${day}.${month}.`;
      case "dd.mm.yyyy":
        return `${day}.${month}.${year}`;
      case "dd.mm.yyyy hh:mm":
        return `${day}.${month}.${year} ${hour}:${minute}`;
      case "yyyy-mm-dd":
        return `${year}-${month}-${day}`;
      case "yy-mm-dd_hh-mm-ss":
        return `${year}-${month}-${day}_${hour}-${minute}-${second}`;
      case "hh-mm-ss":
        return `${hour}-${minute}-${second}`;
      case "hh:mm:ss":
        return `${hour}:${minute}:${second}`;
      case "hh-mm":
        return `${hour}-${minute}`;
      case "hh:mm":
        return `${hour}:${minute}`;
      case "day_name":
        const localeString = "locale" in options.hash ? options.hash.locale : "de-DE"
        return date.toLocaleDateString(localeString, {
          weekday: "long"
        })
      case "original":
        return date;
      default:
        return `${day}.${month}.${year}, ${hour}:${minute}:${second}`;
    }
  } catch(error) {
    return `date helper error: ${error}`
  }
}