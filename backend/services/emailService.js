import transporter from "../config/emailConfig.js";


// Common Email Service
export const sendEmail = async ({to,subject,text,html}) => {

    if (!to || !subject || (!html && !text)) {
        throw new Error("Required email details are missing");
    }

    return transporter.sendMail({
        from: {
            name: process.env.EMAIL_FROM_NAME,
            address: process.env.SMTP_EMAIL
        },

        to,
        subject,
        text,
        html
    });
};


// Send OTP Email
export const sendOTPEmail = async ({email,otp}) => {

    const expiry = Number(process.env.OTP_EXPIRY_MINUTES || 5);

    return sendEmail({
        to: email,

        subject: "Your verification code | The Shoppers Choice",

        text: `Your verification code is ${otp}. It is valid for ${expiry} minutes. Do not share this code with anyone.`,

        html: `
            <div style="
                max-width: 520px;
                margin: 30px auto;
                font-family: Arial, sans-serif;
                border: 1px solid #e5e5e5;
                border-radius: 12px;
                overflow: hidden;
                background: #ffffff;
            ">

                <div style="
                    background: #ff6500;
                    padding: 25px;
                    text-align: center;
                    color: #ffffff;
                ">
                    <h2 style="margin: 0;">
                        The Shoppers Choice
                    </h2>
                </div>

                <div style="padding: 30px;">

                    <h2 style="color: #333333;">
                        Verify Your Email
                    </h2>

                    <p style="color: #666666; line-height: 1.6;">
                        Use the following One-Time Password
                        to complete your verification.
                    </p>

                    <div style="
                        background: #f5f3ee;
                        padding: 20px;
                        text-align: center;
                        border-radius: 8px;
                        margin: 25px 0;
                    ">
                        <span style="
                            font-size: 36px;
                            font-weight: bold;
                            letter-spacing: 10px;
                            color: #1557d5;
                        ">
                            ${otp}
                        </span>
                    </div>

                    <p style="color: #666666;">
                        This OTP is valid for
                        <strong>${expiry} minutes.</strong>
                    </p>

                    <p style="color: #666666;">
                        For your security, do not share
                        this code with anyone.
                    </p>

                    <p style="color: #666666;">
                        If you did not request this code,
                        you can safely ignore this email.
                    </p>

                    <p style="margin-top: 30px;">
                        Regards,<br/>
                        <strong>The Shoppers Choice Team</strong>
                    </p>

                </div>

                <div style="
                    background: #f5f3ee;
                    padding: 18px;
                    text-align: center;
                    font-size: 12px;
                    color: #73736b;
                ">
                    This is an automated email.
                    Please do not reply.
                </div>

            </div>
        `
    });
};



// Password Reset Email
export const sendPasswordResetOTPEmail = async ({email,otp}) => {

    const expiry = Number(process.env.OTP_EXPIRY_MINUTES || 5);

    return sendEmail({
        to: email,

        subject: "Reset Your Password | The Shoppers Choice",

        text: `Your password reset code is ${otp}. It is valid for ${expiry} minutes. Do not share this code.`,

        html: `
            <div style="
                max-width:520px;
                margin:30px auto;
                font-family:Arial,sans-serif;
                border:1px solid #e5e5e5;
                border-radius:12px;
                overflow:hidden;
            ">

                <div style="
                    background:#ff6500;
                    color:#ffffff;
                    padding:25px;
                    text-align:center;
                ">
                    <h2>The Shoppers Choice</h2>
                </div>

                <div style="padding:30px;">

                    <h2 style="color:#333333;">
                        Reset Your Password
                    </h2>

                    <p style="color:#666666;">
                        We received a request to reset
                        your account password.
                    </p>

                    <p style="color:#666666;">
                        Use the following verification
                        code to continue.
                    </p>

                    <div style="
                        background:#f5f3ee;
                        padding:25px;
                        text-align:center;
                        border-radius:8px;
                        margin:25px 0;
                    ">
                        <strong style="
                            font-size:36px;
                            letter-spacing:10px;
                            color:#1557d5;
                        ">
                            ${otp}
                        </strong>
                    </div>

                    <p>
                        This OTP is valid for
                        <strong>${expiry} minutes.</strong>
                    </p>

                    <p style="color:#666666;">
                        Do not share this code with anyone.
                    </p>

                    <p style="color:#666666;">
                        If you did not request a password
                        reset, you can safely ignore this email.
                    </p>

                    <p>
                        Regards,<br/>
                        <strong>The Shoppers Choice Team</strong>
                    </p>

                </div>

                <div style="
                    background:#f5f3ee;
                    padding:18px;
                    text-align:center;
                    font-size:12px;
                    color:#73736b;
                ">
                    This is an automated email.
                    Please do not reply.
                </div>

            </div>
        `
    });
};
