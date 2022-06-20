/*
log the user or member out by destroying the session
Usage:
  session.deregister(req);
*/
export default function(req) {
  req.session.destroy();
};
