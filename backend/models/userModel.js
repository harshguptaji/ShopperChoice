import mongoose from "mongoose";
import bcrypt from "bcryptjs";

function generateReferalCode() {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
        const randomIndex = Math.floor(Math.random() * characters.length);
        code += characters[randomIndex];
    }
    return code;
}

const userSchema = new mongoose.Schema({
    userName: {
        type: String,
        required: true
    },
    userEmail: {
        type: String,
        required: true,
        unique: true
    },
    userMobile: {
        type: String,
        required: true,
        unique: true
    },
    userPassword: {
        type: String,
        required: true,
        select: false
    },
    userRole:{
        type: String,
        enum: ['User', 'Admin', 'Distributor'],
        default: 'User'
    },
    referalCode: {
        type: String,
        unique: true
    },
    coinBalance: {
        type: Number,
        default: 0
    },
    userStatus: {
        type: String,
        enum: ['Active', 'Inactive', 'Blocked'],
        default: 'Active'
    },
    isEmailVerified: {
        type: Boolean,
        default: false
    },
    isMobileVerified: {
        type: Boolean,
        default: false
    },
    passwordResetDate: {
        type: Date
    }

},{timestamps: true});

userSchema.pre('save', async function() {

    // Generate referral code if not present
    if (!this.referalCode) {
        this.referalCode = generateReferalCode();
    }
    // Password hasing logic
    if(this.isModified('userPassword') || this.isNew){
        const salt = await bcrypt.genSalt(10);
        this.userPassword = await bcrypt.hash(this.userPassword, salt);
    }

    // if email and mobile are modified.
    if(this.isModified('userEmail') || this.isModified('userMobile')){
        this.isEmailVerified = false;
        this.isMobileVerified = false;
    }
});



const User = mongoose.model("User", userSchema);
export default User;