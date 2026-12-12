import "dotenv/config";
import nodemailer from "nodemailer";


// Validate environment variables
const requiredEnv = [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_EMAIL",
    "SMTP_PASSWORD"
];

for (const key of requiredEnv) {
    if (!process.env[key]) {
        throw new Error(
            `Missing environment variable: ${key}`
        );
    }
}


// Create SMTP transporter
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,

    port: Number(process.env.SMTP_PORT),

    secure: process.env.SMTP_SECURE === "true",

    auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_PASSWORD
    },

    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000
});


// Debug SMTP configuration
// console.log("SMTP Configuration:", {
//     host: process.env.SMTP_HOST,
//     port: process.env.SMTP_PORT,
//     secure: process.env.SMTP_SECURE,
//     emailConfigured: Boolean(process.env.SMTP_EMAIL),
//     passwordConfigured: Boolean(process.env.SMTP_PASSWORD)
// });


// Verify SMTP connection
export const verifyEmailConnection = async () => {
    try {
        await transporter.verify();

        console.log("SMTP server connected successfully");

    } catch (error) {
        console.error("SMTP connection failed:", error);
    }
};


export default transporter;
