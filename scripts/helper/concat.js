module.exports = function() {
  let string = Array.from(arguments);
  let result = "";
  if (string.length > 0) {
    string.pop()
    result = string.join("")
  }
  return result;
}
