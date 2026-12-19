
const {
    generateAssignments
} = require("./src/algorithms/secretSanta");

// Original event: five participants
const originalParticipants = [
    { userId: "A" },
    { userId: "B" },
    { userId: "C" },
    { userId: "D" },
    { userId: "E" }
];

const restrictions = [
    { from: "A", to: "B", type: "BOTH" },
    { from: "C", to: "D", type: "ONE_WAY" }
];

// Generate the original draw
const originalDraw = generateAssignments(
    originalParticipants,
    restrictions
);

console.log("Original draw:");
console.table(originalDraw);

// Participant E drops out
const updatedParticipants = originalParticipants.filter(
    participant => participant.userId !== "E"
);

console.log("\nParticipant E dropped out.");

// Generate a completely new draw
const newDraw = generateAssignments(
    updatedParticipants,
    restrictions
);

console.log("\nNew draw:");
console.table(newDraw);

// Verify the new draw
const givers = newDraw.map(a => a.giverId);
const recipients = newDraw.map(a => a.recipientId);

const valid =
    newDraw.length === 4 &&
    new Set(givers).size === 4 &&
    new Set(recipients).size === 4 &&
    !givers.includes("E") &&
    !recipients.includes("E");

if (!valid) {
    throw new Error("Dropout test failed!");
}

console.log("\nDropout test passed!");
