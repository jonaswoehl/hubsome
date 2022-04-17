/*
log the user or member out by destroying the session
Usage:
  session.deregister(req);
*/
module.exports = function(req) {
  req.session.destroy();
};
