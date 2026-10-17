import selfsigned from "selfsigned";
import fs from "fs/promises";
import path from "path";

console.log("Generating self-signed certificate (ESM)");

// Define the output directory and file paths
// process.cwd() gives the project"s root directory (where you run the command)
const outputDir = path.join(process.cwd(), "content", "certificates");
const keyPath = path.join(outputDir, "key.pem");
const certPath = path.join(outputDir, "cert.pem");

try {
    const notAfterDate = new Date();
    notAfterDate.setFullYear(notAfterDate.getFullYear() + 1);
    const pems = await selfsigned.generate([
        { name: "commonName", value: "localhost" },
        { name: "countryName", value: "DE" },
        { shortName: "ST", value: "Saxony" },
        { name: "localityName", value: "Dresden" },
        { name: "organizationName", value: "hubsome" },
        { shortName: "OU", value: "hubsome" }], {
        keySize: 2048,
        notAfterDate,
        algorithm: "sha256",
        extensions: [
            { name: "basicConstraints", cA: false },
            {
                name: "keyUsage",
                keyCertSign: false,
                digitalSignature: true,
                keyEncipherment: true,
                dataEncipherment: true
            },
            {
                name: "extKeyUsage",
                serverAuth: true
            },
            {
                // without this, TLS clients (e.g. Node's https module) reject the certificate with
                // ERR_TLS_CERT_ALTNAME_INVALID, since the library's own default SAN doesn't cover "localhost"
                name: "subjectAltName",
                altNames: [
                    { type: 2, value: "localhost" }, // DNS
                    { type: 7, ip: "127.0.0.1" }, // IP
                    { type: 7, ip: "::1" } // IP (IPv6)
                ]
            }
        ]
    });

    if (!pems || !pems.private || !pems.cert) {
        throw new Error("Failed to generate PEMs.");
    }

    await fs.mkdir(outputDir, { recursive: true });

    await fs.writeFile(keyPath, pems.private);
    await fs.writeFile(certPath, pems.cert);

    console.log("certificate and key generated successfully");
    console.log(`directory: ${outputDir}`);
    console.log(`key file: ${keyPath}`);
    console.log(`certificate file: ${certPath}`);

} catch (err) {
    console.error("Error generating or saving certificates:");
    console.error(err);
    process.exit(1); // Exit with an error code
}