export const overlappingSaves = `import { createStore } from "statelane";

const issue = createStore({ title: "Draft" });

const saveA = issue.beginOptimistic({ title: "Ready" });
const saveB = issue.beginOptimistic({ title: "Shipped" });

saveB.confirm();
saveA.rollback();

issue.getSnapshot().title; // "Shipped"`;
