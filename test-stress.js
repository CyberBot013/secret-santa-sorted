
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
    { from: "A", to: "B", type: "BOTH" },
    { from: "C", to: "D", type: "ONE_WAY" }
];

const uniqueDraws = new Set();

for (let run = 1; run <= 100; run++) {
    const assignments = generateAssignments(
        participants,
        restrictions
    );

    // Check that every giver and recipient appears exactly once
    const givers = assignments.map(a => a.giverId);
    const recipients = assignments.map(a => a.recipientId);

    if (
        givers.length !== 5 ||
        new Set(givers).size !== 5 ||
        new Set(recipients).size !== 5
    ) {
        throw new Error(`Invalid participant count on run ${run}`);
    }

    // Check individual assignments
    for (const assignment of assignments) {
        if (assignment.giverId === assignment.recipientId) {
            throw new Error(`Self-assignment on run ${run}`);
        }

        if (
            assignment.giverId === "A" &&
            assignment.recipientId === "B"
        ) {
            throw new Error(`Restriction violated on run ${run}`);
        }

        if (
            assignment.giverId === "B" &&
            assignment.recipientId === "A"
        ) {
            throw new Error(`Restriction violated on run ${run}`);
        }

        if (
            assignment.giverId === "C" &&
            assignment.recipientId === "D"
        ) {
            throw new Error(`Restriction violated on run ${run}`);
        }
    }

    // Store a representation of this draw
    const signature = assignments
        .map(a => `${a.giverId}->${a.recipientId}`)
        .sort()
        .join("|");

    uniqueDraws.add(signature);
}

console.log("100 draws completed successfully!");
console.log("Unique arrangements:", uniqueDraws.size);
