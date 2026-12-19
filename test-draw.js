
const {
    generateAssignments
} = require("./src/algorithms/secretSanta");

const participants = [
    { userId: "A" },
    { userId: "B" },
    { userId: "C" },
    { userId: "D" },
    { userId: "E" }
];

const restrictions = [
    {
        from: "A",
        to: "B",
        type: "BOTH"
    },
    {
        from: "C",
        to: "D",
        type: "ONE_WAY"
    }
];

try {
    const result = generateAssignments(
        participants,
        restrictions
    );

    console.log("Generated assignments:");
    console.table(result);
} catch (error) {
    console.error(error.message);
}
