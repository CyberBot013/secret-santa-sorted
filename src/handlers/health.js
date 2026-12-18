
const { success } = require("../utils/response");

function healthCheck() {
    return success({
        status: "healthy",
        environment: "development"
    }, "Secret Santa backend is running!");
}

module.exports = {
    healthCheck
};
