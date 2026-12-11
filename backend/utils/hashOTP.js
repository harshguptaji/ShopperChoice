import { createHmac, timingSafeEqual } from "node:crypto";

export const hashOTP = ({otp,userId,purpose,destination}) => {

    if (!process.env.OTP_SECRET) {
        throw new Error("OTP secret is not configured");
    }

    return createHmac("sha256", process.env.OTP_SECRET)
        .update(
            JSON.stringify([
                userId.toString(),
                purpose,
                destination,
                otp
            ])
        )
        .digest("hex");
};


export const compareOTP = (generatedHash, storedHash) => {

    const first = Buffer.from(generatedHash, "hex");
    const second = Buffer.from(storedHash, "hex");

    if (first.length !== second.length) {
        return false;
    }

    return timingSafeEqual(first, second);
};