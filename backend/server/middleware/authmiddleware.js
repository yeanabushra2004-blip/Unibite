import jwt from "jsonwebtoken";
import User from "../model/user.js";

const accountRoles = new Set(["user", "vendor", "admin"]);
const getJwtSecret = () => {
	const secret = process.env.JWT_SECRET;
	if (typeof secret !== "string" || secret.length < 32) {
		throw new Error("JWT_SECRET must be configured with at least 32 characters.");
	}
	return secret;
};

// Verify the Bearer token before allowing access to protected routes.
export const authenticate = async (req, res, next) => {
	const authorization = req.headers.authorization;
	const token = authorization?.startsWith("Bearer ")
		? authorization.slice(7)
		: null;

	if (!token) {
		return res.status(401).json({ message: "Authentication required" });
	}

	let payload;
	try {
		payload = jwt.verify(token, getJwtSecret());
	} catch {
		return res.status(401).json({ message: "Invalid or expired token" });
	}

	try {
		const user = await User.findById(payload.id).select("role active").lean();
		if (!user || !accountRoles.has(user.role)) {
			return res.status(401).json({ message: "Account not found" });
		}
			if (user.active === false) {
				return res.status(403).json({ message: "This account has been suspended" });
			}
		req.user = { ...payload, role: user.role };
		next();
	} catch (error) {
		console.error("Authentication account lookup failed:", error);
		return res.status(500).json({ message: "Could not verify account access" });
	}
};

// Restrict a route to one or more allowed user roles.
export const authorizeRoles = (...roles) => (req, res, next) => {
	if (!req.user || !roles.includes(req.user.role)) {
		return res.status(403).json({ message: "You do not have permission" });
	}

	next();
};
