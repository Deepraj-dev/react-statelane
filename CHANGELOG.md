# Changelog

## 0.3.0 (unreleased)

- Add `store.batch(callback)` to group synchronous writes into one final notification per changed subscription. Nested batches share the outer notification boundary.
- Add `store.subscribeOptimistic(listener)` and the `OptimisticEvent` type to inspect edit starts, confirmations, and rollbacks. The homepage save demo shows these events.
- Add opt-in cross-tab preference sync with `syncTabs: true` for browser storage. Incoming values go through validation and migration, and the receiving tab skips echo writes.
- Add React and Next.js batching examples, a two-tab preference demo, and a benchmark for three writes to one issue.

## 0.2.0 (2026-11-30)

- Add `runOptimistic` to apply an edit immediately, confirm it when the operation succeeds, and roll it back when the operation fails.
- Add `subscribeField`, `useField`, and `useStoreField` for direct top-level field subscriptions. Updates to unrelated fields skip those subscriptions.
- Add reproducible benchmarks for general selectors and field subscriptions, with React and Next.js issue-board examples.
- Add interactive save controls and dark mode to the website. Improve docs scroll positioning and mobile navigation.

[npm package](https://www.npmjs.com/package/react-statelane/v/0.2.0) · [GitHub release](https://github.com/Deepraj-dev/react-statelane/releases/tag/v0.2.0)

## 0.1.1 (2026-11-30)

- Expand the npm README with copyable TypeScript, React, and Next.js quickstart examples.
- Document optimistic updates, persistence, store methods, React hooks, and public TypeScript types.

[npm package](https://www.npmjs.com/package/react-statelane/v/0.1.1) · [GitHub release](https://github.com/Deepraj-dev/react-statelane/releases/tag/v0.1.1)

## 0.1.0 (2026-11-30)

- Publish the TypeScript core with immutable snapshots, atomic commits, and selector subscriptions.
- Add optimistic edits that settle independently and preserve newer writes when older saves fail.
- Add scoped React providers and hooks, Next.js App Router hydration from an initial snapshot, and selective, versioned persistence.

[npm package](https://www.npmjs.com/package/react-statelane/v/0.1.0) · [GitHub release](https://github.com/Deepraj-dev/react-statelane/releases/tag/v0.1.0)
