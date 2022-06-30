import crypto from "crypto";
import * as config from "../../config.js";
import * as shared from "../shared/index.js";

function create(length) {
  // the token needs to be converted to hex to be readable appropriately
  let token = crypto.randomBytes(length).toString("hex");
  return token;
};

function getExpiryDate(date, minutes) {
  let duration = config.security.token_durability;
  if (typeof minutes !== "undefined") {
    duration = minutes
  }
  let inputDate = date;
  if (typeof date !== "object") {
    inputDate = new Date(date)
  }
  let expiryDate = new Date(inputDate.getTime() + duration * 60 * 1000)
  return expiryDate
}

export {create, getExpiryDate};