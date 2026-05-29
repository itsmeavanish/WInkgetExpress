const KEY = "captain_session";
const PENDING = "captain_pending_phone";

export type Session = { phone: string; loggedInAt: number };

export const mockAuth = {
  getSession(): Session | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  },
  isAuthenticated() {
    return !!this.getSession();
  },
  startLogin(phone: string) {
    if (typeof window === "undefined") return;
    localStorage.setItem(PENDING, phone);
  },
  getPendingPhone(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(PENDING);
  },
  verifyOtp(code: string) {
    if (code !== "123456" && code.length !== 6) {
      throw new Error("Invalid OTP. Use 123456 for demo.");
    }
    const phone = this.getPendingPhone() ?? "+91 98765 43210";
    const session: Session = { phone, loggedInAt: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(session));
    localStorage.removeItem(PENDING);
    return session;
  },
  logout() {
    if (typeof window === "undefined") return;
    localStorage.removeItem(KEY);
  },
};
