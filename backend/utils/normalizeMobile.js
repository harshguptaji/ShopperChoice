import {parsePhoneNumberFromString} from "libphonenumber-js";

export const normalizeMobile = (mobile) => {

    if (typeof mobile !== "string") {
        throw new Error("Invalid mobile number");
    }

    const phoneNumber = parsePhoneNumberFromString(
        mobile.trim(),
        "IN"
    );

    if (!phoneNumber || !phoneNumber.isValid()) {
        throw new Error("Invalid mobile number");
    }

    return phoneNumber.number;
};
