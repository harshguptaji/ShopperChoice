import {verifyService} from "../config/twilioConfig.js";
import{normalizeMobile} from "../utils/normalizeMobile.js";


// SEND MOBILE OTP
export const sendMobileOTPService = async ({mobile}) => {

    const phoneNumber = normalizeMobile(mobile);

    const verification = await verifyService
        .verifications.create({
            to: phoneNumber,
            channel: "sms"
        });

    return {
        sid: verification.sid,
        status: verification.status
    };
};


// VERIFY MOBILE OTP
export const verifyMobileOTPService = async ({mobile,otp}) => {

    const phoneNumber = normalizeMobile(mobile);

    if (
        typeof otp !== "string" ||
        !/^\d{6}$/.test(otp)
    ) {
        throw new Error("Invalid OTP format");
    }

    const verification = await verifyService
        .verificationChecks.create({
            to: phoneNumber,
            code: otp
        });

    return {
        status: verification.status,
        verified: verification.status === "approved"
    };
};
