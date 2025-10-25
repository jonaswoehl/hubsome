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
    const pems = selfsigned.generate([
        { name: "commonName", value: "localhost" },
        { name: "countryName", value: "DE" },
        { name: "stateOrProvinceName", value: "Saxony" },
        { name: "localityName", value: "Dresden" },
        { name: "organizationName", value: "hubsome" },
        { name: "organizationalUnitName", value: "hubsome" }], {
        keySize: 2048,
        days: 365,
        algorithm: "sha256"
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