import crypto from "crypto";
import * as config from "../../config.js";
import * as shared from "../shared/index.js";

function create(length) {
  // the token needs to be converted to hex to be readable appropriately
  let token = crypto.randomBytes(length).toString("hex");
  return token;
};

function getExpiryDate(date, minutes) {
  const duration = minutes ? minutes * 60 * 1000 : config.security.signin.token_window;
  const inputDate = typeof date !== "object" ? new Date(date) : date;
  const expiryDate = new Date(inputDate.getTime() + duration)
  return expiryDate
}

export {create, getExpiryDate};