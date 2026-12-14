
import mongoose from "mongoose";
import {
  randomUUID,
  createHmac,
  timingSafeEqual,
} from "node:crypto";

import User from "../models/userModel.js";
import OTP from "../models/otpModel.js";
import ContactChange from "../models/contactChangeModel.js";

import { generateOTP } from "../utils/generateOTP.js";
import { normalizeMobile } from "../utils/normalizeMobile.js";
import { sendOTPEmail } from "../services/emailService.js";
import { adminVerifyService } from "../config/twilioConfig.js";


// ==================================================
// CONFIGURATION
// ==================================================

const ALLOWED_ROLES = Object.freeze([
  "Admin",
  "SubAdmin",
  "UserManager",
  "SupportManager",
]);

const STAFF_ROLES = Object.freeze([
  "Admin",
  "SubAdmin",
  "Financial",
  "OrderManager",
  "ProductManager",
  "UserManager",
  "DistributorManager",
  "SupportManager",
]);

const OTP_EXPIRY_MINUTES = 5;
const OTP_RESEND_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

const CONTACT_CONFIG = {
  Email: {
    field: "userEmail",
    verifiedField: "userEmailVerified",
    requestField: "newEmail",
  },

  Mobile: {
    field: "userMobile",
    verifiedField: "userMobileVerified",
    requestField: "newMobile",
  },
};

const USER_PUBLIC_FIELDS = `
  userName
  userEmail
  userMobile
  userEmailVerified
  userMobileVerified
  userStatus
  userRole
  updatedAt
`;


// ==================================================
// CUSTOM API ERROR
// ==================================================

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}


// ==================================================
// HASH CONTACT OTP
// ==================================================

const hashContactOTP = (
  otp,
  challengeId,
  userId,
  adminId,
  destination
) => {
  return createHmac("sha256", process.env.OTP_SECRET)
    .update(
      JSON.stringify([
        otp,
        challengeId,
        userId.toString(),
        adminId.toString(),
        destination,
      ])
    )
    .digest("hex");
};


// ==================================================
// COMPARE OTP HASH
// ==================================================

const compareContactOTP = (expectedHash, storedHash) => {
  if (
    typeof storedHash !== "string" ||
    !/^[a-f0-9]{64}$/i.test(storedHash)
  ) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(expectedHash, "hex"),
    Buffer.from(storedHash, "hex")
  );
};


// ==================================================
// VALIDATE EMAIL
// ==================================================

const validateEmail = (value) => {
  if (typeof value !== "string") {
    throw new ApiError(400, "Email is required");
  }

  const email = value.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (
    email.length > 254 ||
    !emailRegex.test(email)
  ) {
    throw new ApiError(400, "Invalid email address");
  }

  return email;
};


// ==================================================
// VALIDATE MOBILE
// ==================================================

const validateMobile = (value) => {
  try {
    return normalizeMobile(value);
  } catch {
    throw new ApiError(400, "Invalid mobile number");
  }
};


// ==================================================
// NORMALIZE CONTACT
// ==================================================

const normalizeContact = (channel, value) => {
  return channel === "Email"
    ? validateEmail(value)
    : validateMobile(value);
};


// ==================================================
// COMMON ERROR HANDLER
// ==================================================

const handleError = (res, error) => {
  if (error instanceof ApiError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        "Contact already registered or another request is pending",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: Object.values(error.errors).map(
        (err) => err.message
      ),
    });
  }

  console.error(
    "Admin contact change error:",
    error.name,
    error.code
  );

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};


// ==================================================
// GET TARGET USER
// ==================================================

const getTargetUser = async (req) => {
  const { userId } = req.params;

  // CHECK STAFF AUTHORIZATION

  if (
    !req.user?.userRole?.some((role) =>
      ALLOWED_ROLES.includes(role)
    )
  ) {
    throw new ApiError(
      403,
      "You are not authorized to change contact details"
    );
  }

  // VALIDATE USER ID

  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new ApiError(400, "Invalid user ID");
  }

  // FIND USER

  const user = await User.findById(userId).select(`
    userName
    userEmail
    userMobile
    userRole
    userStatus
    +tokenVersion
  `);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // PREVENT SELF MODIFICATION

  if (
    user._id.toString() === req.user._id.toString()
  ) {
    throw new ApiError(
      403,
      "Use your own account settings"
    );
  }

  // PROTECT ADMIN ACCOUNTS

  if (user.userRole.includes("Admin")) {
    throw new ApiError(
      403,
      "Admin accounts cannot be modified through this API"
    );
  }

  // PROTECT OTHER STAFF ACCOUNTS

  const isAdmin = req.user.userRole.includes("Admin");

  const isTargetStaff = user.userRole.some((role) =>
    STAFF_ROLES.includes(role)
  );

  if (!isAdmin && isTargetStaff) {
    throw new ApiError(
      403,
      "Only Admin can modify staff accounts"
    );
  }

  // VALIDATE TOKEN VERSION

  if (!Number.isSafeInteger(user.tokenVersion)) {
    throw new ApiError(
      409,
      "User account requires migration"
    );
  }

  return user;
};


// ==================================================
// CHECK CONTACT AVAILABILITY
// ==================================================

const checkAvailability = async (
  user,
  field,
  newContact
) => {
  if (user[field] === newContact) {
    throw new ApiError(
      400,
      "New contact must be different from the existing contact"
    );
  }

  const existingUser = await User.exists({
    [field]: newContact,
    _id: {
      $ne: user._id,
    },
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "Contact is already registered"
    );
  }
};


// ==================================================
// CREATE CONTACT CHANGE REQUEST
// ==================================================

const createContactRequest = async ({
  user,
  adminId,
  channel,
  oldContact,
  newContact,
  challengeId,
  otpHash = null,
}) => {
  const now = new Date();

  const cooldownTime = new Date(
    now.getTime() - OTP_RESEND_SECONDS * 1000
  );

  const expiresAt = new Date(
    now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000
  );

  try {
    return await ContactChange.findOneAndUpdate(
      {
        userId: user._id,
        channel,

        $or: [
          {
            lastSentAt: {
              $lte: cooldownTime,
            },
          },
          {
            expiresAt: {
              $lte: now,
            },
          },
        ],
      },

      {
        $set: {
          userId: user._id,
          adminId,
          channel,
          oldContact,
          newContact,
          challengeId,
          otpHash,
          verificationSid: null,
          tokenVersion: user.tokenVersion,
          attempts: 0,
          lastSentAt: now,
          expiresAt,
          isUsed: false,
          isReady: false,
          verifiedAt: null,
        },
      },

      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
      }
    );
  } catch (error) {
    if (error.code === 11000) {
      const pending = await ContactChange.exists({
        userId: user._id,
        channel,

        lastSentAt: {
          $gt: cooldownTime,
        },
      });

      if (pending) {
        throw new ApiError(
          429,
          "Please wait before requesting another OTP"
        );
      }
    }

    throw error;
  }
};


// ==================================================
// CONFIRM STAFF PASSWORD
// ==================================================

const confirmAdminPassword = async (req) => {
  const { adminPassword } = req.body || {};

  if (
    typeof adminPassword !== "string" ||
    !adminPassword ||
    Buffer.byteLength(adminPassword, "utf8") > 72
  ) {
    throw new ApiError(
      400,
      "Valid password confirmation is required"
    );
  }

  const actor = await User.findOne({
    _id: req.user._id,

    userStatus: "Active",

    userRole: {
      $in: ALLOWED_ROLES,
    },

    tokenVersion: req.user.tokenVersion,
  }).select("userRole +userPassword +tokenVersion");

  if (
    !actor ||
    !(await actor.comparePassword(adminPassword))
  ) {
    throw new ApiError(
      403,
      "Invalid staff credentials"
    );
  }
};


// ==================================================
// GET VERIFICATION REQUEST
// ==================================================

const getVerificationRequest = async ({
  req,
  user,
  channel,
  newContact,
}) => {
  const { otp, challengeId } = req.body || {};

  // VALIDATE OTP

  if (
    typeof otp !== "string" ||
    !/^\d{6}$/.test(otp)
  ) {
    throw new ApiError(
      400,
      "Please provide a valid 6-digit OTP"
    );
  }

  // VALIDATE CHALLENGE ID

  const uuidRegex =
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

  if (
    typeof challengeId !== "string" ||
    !uuidRegex.test(challengeId)
  ) {
    throw new ApiError(
      400,
      "Invalid challenge ID"
    );
  }

  const { field } = CONTACT_CONFIG[channel];

  // FIND REQUEST AND RESERVE ONE ATTEMPT

  const request = await ContactChange.findOneAndUpdate(
    {
      userId: user._id,
      adminId: req.user._id,
      channel,
      challengeId,

      oldContact: user[field],
      newContact,

      tokenVersion: user.tokenVersion,

      isUsed: false,
      isReady: true,

      expiresAt: {
        $gt: new Date(),
      },

      attempts: {
        $lt: OTP_MAX_ATTEMPTS,
      },
    },

    {
      $inc: {
        attempts: 1,
      },
    },

    {
      returnDocument: "after",
    }
  ).select("+otpHash");

  if (!request) {
    throw new ApiError(
      400,
      "OTP expired, invalid or maximum attempts reached"
    );
  }

  return request;
};


// ==================================================
// SAVE VERIFIED CONTACT
// ==================================================

const saveVerifiedContact = async ({
  req,
  user,
  request,
  channel,
  newContact,
}) => {
  const { field, verifiedField } =
    CONTACT_CONFIG[channel];

  const session = await mongoose.startSession();

  let updatedUser;

  try {
    await session.withTransaction(async () => {

      // RECHECK STAFF AUTHORIZATION

      const actor = await User.findOne({
        _id: req.user._id,

        userStatus: "Active",

        userRole: {
          $in: ALLOWED_ROLES,
        },

        tokenVersion: req.user.tokenVersion,
      })
        .select("userRole")
        .session(session);

      if (!actor) {
        throw new ApiError(
          403,
          "Staff session is no longer authorized"
        );
      }

      const protectedRoles = actor.userRole.includes(
        "Admin"
      )
        ? ["Admin"]
        : STAFF_ROLES;


      // RECHECK CONTACT AVAILABILITY

      const existingUser = await User.exists({
        [field]: newContact,

        _id: {
          $ne: user._id,
        },
      }).session(session);

      if (existingUser) {
        throw new ApiError(
          409,
          "Contact is already registered"
        );
      }


      // CONSUME VERIFICATION REQUEST

      const consumed = await ContactChange.updateOne(
        {
          _id: request._id,
          challengeId: request.challengeId,

          userId: user._id,
          adminId: req.user._id,

          channel,
          newContact,
          oldContact: request.oldContact,

          tokenVersion: request.tokenVersion,

          isUsed: false,
          isReady: true,

          expiresAt: {
            $gt: new Date(),
          },
        },

        {
          $set: {
            isUsed: true,
            verifiedAt: new Date(),
          },
        },

        { session }
      );

      if (consumed.modifiedCount !== 1) {
        throw new ApiError(
          409,
          "Verification request is no longer valid"
        );
      }


      // UPDATE USER CONTACT DETAILS

      updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,

          [field]: request.oldContact,

          tokenVersion: request.tokenVersion,

          userRole: {
            $nin: protectedRoles,
          },
        },

        {
          $set: {
            [field]: newContact,
            [verifiedField]: true,
          },

          $inc: {
            tokenVersion: 1,
          },
        },

        {
          session,
          returnDocument: "after",
          runValidators: true,
        }
      ).select(USER_PUBLIC_FIELDS);

      if (!updatedUser) {
        throw new ApiError(
          409,
          "User details changed. Please request a new OTP"
        );
      }


      // INVALIDATE EXISTING OTP AND PASSWORD RESET

      await OTP.deleteMany(
        {
          userId: user._id,
        },
        { session }
      );


      // REMOVE OTHER PENDING CONTACT CHANGES

      await ContactChange.deleteMany(
        {
          userId: user._id,

          _id: {
            $ne: request._id,
          },
        },
        { session }
      );
    });

    return updatedUser;

  } finally {
    await session.endSession();
  }
};


// ==================================================
// COMMON SEND CONTACT OTP FUNCTION
// ==================================================

const sendContactOTP = async (req, res, channel) => {
  try {
    res.set("Cache-Control", "no-store");

    const config = CONTACT_CONFIG[channel];

    const user = await getTargetUser(req);

    const newContact = normalizeContact(
      channel,
      req.body?.[config.requestField]
    );

    await checkAvailability(
      user,
      config.field,
      newContact
    );


    // GENERATE CHALLENGE ID

    const challengeId = randomUUID();


    // GENERATE EMAIL OTP

    const otp =
      channel === "Email" ? generateOTP() : null;


    // HASH EMAIL OTP

    const otpHash =
      channel === "Email"
        ? hashContactOTP(
            otp,
            challengeId,
            user._id,
            req.user._id,
            newContact
          )
        : null;


    // CREATE CONTACT CHANGE REQUEST

    const request = await createContactRequest({
      user,
      adminId: req.user._id,
      channel,
      oldContact: user[config.field],
      newContact,
      challengeId,
      otpHash,
    });


    // SEND OTP

    try {
      let verificationSid = null;

      if (channel === "Email") {

        // SEND EMAIL OTP USING NODEMAILER

        await sendOTPEmail({
          email: newContact,
          otp,
        });

      } else {

        // SEND MOBILE OTP USING TWILIO

        const verification =
          await adminVerifyService.verifications.create({
            to: newContact,
            channel: "sms",
          });

        if (verification.status !== "pending") {
          throw new Error(
            "Unable to initiate mobile verification"
          );
        }

        verificationSid = verification.sid;
      }


      // MARK VERIFICATION REQUEST READY

      const result = await ContactChange.updateOne(
        {
          _id: request._id,
          challengeId,
          isUsed: false,
          isReady: false,

          expiresAt: {
            $gt: new Date(),
          },
        },

        {
          $set: {
            verificationSid,
            isReady: true,
          },
        }
      );

      if (result.modifiedCount !== 1) {
        throw new Error(
          "Contact request changed or expired"
        );
      }

    } catch (error) {

      // INVALIDATE FAILED REQUEST BUT KEEP COOLDOWN

      await ContactChange.updateOne(
        {
          _id: request._id,
          challengeId,
          isUsed: false,
        },
        {
          $set: {
            isReady: false,
            isUsed: true,
            otpHash: null,
          },
        }
      );

      console.error(
        "Contact OTP delivery failed:",
        error.name,
        error.code
      );

      throw new ApiError(
        error.status === 429 ? 429 : 503,
        `Unable to send ${channel.toLowerCase()} OTP`
      );
    }


    // SUCCESS RESPONSE

    return res.status(200).json({
      success: true,

      message:
        `OTP sent to new ${channel.toLowerCase()} successfully`,

      data: {
        challengeId,

        expiresIn: Math.max(
          0,
          Math.ceil(
            (request.expiresAt.getTime() - Date.now()) / 1000
          )
        ),

        resendAfter: OTP_RESEND_SECONDS,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
};


// ==================================================
// COMMON VERIFY OTP AND UPDATE CONTACT FUNCTION
// ==================================================

const verifyAndUpdateContact = async (
  req,
  res,
  channel
) => {
  try {
    res.set("Cache-Control", "no-store");

    const config = CONTACT_CONFIG[channel];

    const user = await getTargetUser(req);

    const newContact = normalizeContact(
      channel,
      req.body?.[config.requestField]
    );

    const { otp } = req.body || {};


    // CONFIRM STAFF PASSWORD

    await confirmAdminPassword(req);


    // CHECK CONTACT AVAILABILITY

    await checkAvailability(
      user,
      config.field,
      newContact
    );


    // GET VERIFICATION REQUEST

    const request = await getVerificationRequest({
      req,
      user,
      channel,
      newContact,
    });


    // ==============================================
    // VERIFY EMAIL OTP
    // ==============================================

    if (channel === "Email") {
      const expectedHash = hashContactOTP(
        otp,
        request.challengeId,
        user._id,
        req.user._id,
        newContact
      );

      const isValid = compareContactOTP(
        expectedHash,
        request.otpHash
      );

      if (!isValid) {
        throw new ApiError(400, "Invalid OTP");
      }
    }


    // ==============================================
    // VERIFY MOBILE OTP
    // ==============================================

    if (channel === "Mobile") {
      if (!request.verificationSid) {
        throw new ApiError(
          400,
          "Invalid mobile verification request"
        );
      }

      let verification;

      try {
        verification =
          await adminVerifyService.verificationChecks.create({
            verificationSid: request.verificationSid,
            code: otp,
          });

      } catch (error) {

        if (
          error.status === 404 ||
          error.code === 20404
        ) {
          throw new ApiError(
            400,
            "Invalid or expired OTP"
          );
        }

        if (
          error.status === 429 ||
          error.code === 60202
        ) {
          throw new ApiError(
            429,
            "Maximum verification attempts reached"
          );
        }

        throw new ApiError(
          503,
          "Mobile verification service unavailable"
        );
      }

      if (verification.status !== "approved") {
        throw new ApiError(
          400,
          "Invalid OTP"
        );
      }

      if (verification.to !== newContact) {
        throw new ApiError(
          400,
          "Verification destination mismatch"
        );
      }
    }


    // SAVE VERIFIED CONTACT

    const updatedUser = await saveVerifiedContact({
      req,
      user,
      request,
      channel,
      newContact,
    });


    // SUCCESS RESPONSE

    return res.status(200).json({
      success: true,

      message:
        `${channel} updated and verified successfully`,

      data: updatedUser,
    });

  } catch (error) {
    return handleError(res, error);
  }
};


// API 1 - SEND EMAIL CHANGE OTP

export const sendEmailChangeOTP = async (req, res) => {
  return sendContactOTP(req, res, "Email");
};


// API 2 - VERIFY OTP AND UPDATE EMAIL

export const editEmailByAdmin = async (req, res) => {
  return verifyAndUpdateContact(req, res, "Email");
};

// API 3 - SEND MOBILE CHANGE OTP

export const sendMobileChangeOTP = async (req, res) => {
  return sendContactOTP(req, res, "Mobile");
};

// API 4 - VERIFY OTP AND UPDATE MOBILE

export const editMobileByAdmin = async (req, res) => {
  return verifyAndUpdateContact(req, res, "Mobile");
};
