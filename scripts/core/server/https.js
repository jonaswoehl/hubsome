import https from "https";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../../config.js";

function create(app) {
    return new Promise(async function(resolve, reject) {
        try {
            const server = https.createServer({
                key: await fs.readFile(path.join(config.app.root, config.app.certificate.path, config.app.certificate.directory, "key.pem")),
                cert: await fs.readFile(path.join(config.app.root, config.app.certificate.path, config.app.certificate.directory, "cert.pem"))
                // passphrase: "elaskon_hub_2023"
            }, app);
            server.listen(config.app.port, function () {
                console.log(`https server listening on port ${config.app.port}`);
                resolve(server);
            });
        } catch(error) {
            reject(error)
        }
    })
};

export { create }