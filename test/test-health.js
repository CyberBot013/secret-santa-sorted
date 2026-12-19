
const { healthCheck } = require("./src/handlers/health");

const response = healthCheck();

console.log("Status Code:", response.statusCode);
console.log("Response Body:", JSON.parse(response.body));
