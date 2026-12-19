
const { randomUUID, randomInt } = require("node:crypto");

const INVITE_CHARACTERS =
    "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createEventId() {
    return randomUUID();
}

function createInviteCode(length = 8) {
    if (!Number.isInteger(length) || length < 6 || length > 12) {
        throw new Error("Invite code length must be between 6 and 12.");
    }

    let code = "";

    for (let i = 0; i < length; i++) {
        const index = randomInt(INVITE_CHARACTERS.length);
        code += INVITE_CHARACTERS[index];
    }

    return code;
}

module.exports = {
    createEventId,
    createInviteCode
};
