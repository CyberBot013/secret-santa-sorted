
require("dotenv").config();

const requiredEnv = [];

for (const variable of requiredEnv) {
    if (!process.env[variable]) {
        throw new Error(`Missing environment variable: ${variable}`);
    }
}

module.exports = {
    nodeEnv: process.env.NODE_ENV || "development",
    awsRegion: process.env.AWS_REGION || "ap-south-1",
    dynamoDbTable: process.env.DYNAMODB_TABLE || "SecretSantaData"
};
