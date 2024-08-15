import crypto from "crypto";
import * as core from "../core/index.js";

function create(length) {
  // the token needs to be converted to hex to be readable appropriately
  let token = crypto.randomBytes(length).toString("hex");
  return token;
}

function getExpiryDate(date, minutes) {
  const setting = core.cache.core.get("setting");
  const duration = minutes ? minutes * 60 * 1000 : setting.core.security.session.signin.token.window;
  const inputDate = typeof date !== "object" ? new Date(date) : date;
  const expiryDate = new Date(inputDate.getTime() + duration);
  return expiryDate;
}

export { create, getExpiryDate };