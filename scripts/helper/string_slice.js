module.exports = function(target, options) {
  try {
    return target.slice(options.hash.from, options.hash.to)
  } catch(error) {
    return ""
  }
}
