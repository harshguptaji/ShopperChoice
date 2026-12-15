import userData from '../DATA/userData.json';
import orderData from '../DATA/purchaseHistoryData.json';
// Mock only: replace these methods with Axios calls when API contracts are confirmed.
let user = structuredClone(userData.data);
const response = data => Promise.resolve({ success: true, data: structuredClone(data) });
export const customerDashboardService = {
    getProfile: () => response(user),
    getOrders: () => response(orderData.data),
    async updateProfile({ userName }) { if (userName.trim().length < 2 || userName.trim().length > 30)
        throw new Error('Name must contain 2–30 characters'); user = { ...user, userName: userName.trim() }; return response(user); },
    async sendOTP(channel) { if (!['Email', 'Mobile'].includes(channel))
        throw new Error('Invalid channel'); return response({ message: 'Demo OTP: 123456' }); },
    async verifyOTP(channel, otp) { if (!['Email', 'Mobile'].includes(channel) || otp !== '123456')
        throw new Error('Invalid demo OTP'); user = { ...user, [channel === 'Email' ? 'userEmailVerified' : 'userMobileVerified']: true }; return response(user); },
    async changePassword({ currentPassword, newPassword }) { if (!currentPassword || newPassword.length < 8 || newPassword === currentPassword || new TextEncoder().encode(newPassword).length > 72)
        throw new Error('Enter a different password of 8 characters or more, maximum 72 bytes'); return response({ message: 'Demo validation only; no password changed.' }); },
    logout: () => response(null)
};
