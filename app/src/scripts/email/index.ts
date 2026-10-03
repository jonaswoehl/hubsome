import send from "@src/scripts/email/send.js";
import signin from "@src/scripts/email/signin.js";
import signup from "@src/scripts/email/signup.js";
import passwordReset from "@src/scripts/email/password-reset.js";
import * as connection from "@src/scripts/email/connection.js";

export default { connection, send, signin, signup, password_reset: passwordReset };
