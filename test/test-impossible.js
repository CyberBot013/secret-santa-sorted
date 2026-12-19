
const {
    generateAssignments
} = require("./src/algorithms/secretSanta");

const participants = [
    { userId: "A" },
    { userId: "B" },
    { userId: "C" }
];

// Everyone is forbidden from gifting to everyone else.
const restrictions = [
    { from: "A", to: "B", type: "BOTH" },
    { from: "A", to: "C", type: "BOTH" },
    { from: "B", to: "C", type: "BOTH" }
];

try {
    const result = generateAssignments(
        participants,
        restrictions
    );

    console.log("Generated assignments:");
    console.table(result);

} catch (error) {
    console.log("Expected result:", error.message);
}
