import "dotenv/config";
import twilio from "twilio";

const requiredEnv = [
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_VERIFY_SERVICE_SID"
];

for (const key of requiredEnv) {
    if (!process.env[key]) {
        throw new Error(
            `Missing environment variable: ${key}`
        );
    }
}

const twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN,
    {
        timeout: 15000
    }
);

export const verifyService = twilioClient.verify.v2.services(process.env.TWILIO_VERIFY_SERVICE_SID);

export default twilioClient;

export const adminVerifyService =
    twilioClient.verify.v2.services(
        process.env.TWILIO_VERIFY_SERVICE_SID
    );
