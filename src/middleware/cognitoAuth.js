
const { CognitoJwtVerifier } = require("aws-jwt-verify");

const verifier = CognitoJwtVerifier.create({
    userPoolId: "ap-south-1_koM1RlyYY",
    tokenUse: "access",
    clientId: "5h08icegl4ugaqvl6hl8agc0ek"
});

async function authenticateRequest(req) {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
        const error = new Error("Missing or invalid authorization token.");
        error.statusCode = 401;
        throw error;
    }

    const token = authorization.slice(7).trim();

    if (!token) {
        const error = new Error("Authentication token is empty.");
        error.statusCode = 401;
        throw error;
    }

    try {
        const payload = await verifier.verify(token);

        if (!payload.sub) {
            throw new Error("Token does not contain a user identity.");
        }

        return payload.sub;

    } catch (error) {
        const authError = new Error("Invalid or expired authentication token.");
        authError.statusCode = 401;
        throw authError;
    }
}

module.exports = { authenticateRequest };
