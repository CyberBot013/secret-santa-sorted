
const {
    generateAssignments
} = require("./src/algorithms/secretSanta");

const validParticipants = [
    { userId: "A" },
    { userId: "B" },
    { userId: "C" }
];

const tests = [
    {
        name: "Only one participant",
        participants: [{ userId: "A" }],
        restrictions: []
    },
    {
        name: "Duplicate participant IDs",
        participants: [
            { userId: "A" },
            { userId: "A" }
        ],
        restrictions: []
    },
    {
        name: "Missing user ID",
        participants: [
            { userId: "A" },
            {}
        ],
        restrictions: []
    },
    {
        name: "Unknown participant in restriction",
        participants: validParticipants,
        restrictions: [
            { from: "A", to: "X", type: "ONE_WAY" }
        ]
    },
    {
        name: "Invalid restriction type",
        participants: validParticipants,
        restrictions: [
            { from: "A", to: "B", type: "SOMETIMES" }
        ]
    },
    {
        name: "Self-restriction",
        participants: validParticipants,
        restrictions: [
            { from: "A", to: "A", type: "BOTH" }
        ]
    },
    {
        name: "Restrictions must be an array",
        participants: validParticipants,
        restrictions: "not-an-array"
    }
];

for (const test of tests) {
    try {
        generateAssignments(
            test.participants,
            test.restrictions
        );

        console.log("FAILED:", test.name);
    } catch (error) {
        console.log("PASSED:", test.name);
        console.log("  Reason:", error.message);
    }
}
