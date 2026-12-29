// #region canary
// Never called. The comment below hides a real floating promise. If Oxlint calls the comment
// unused, the type-aware rules didn't run on this project, and lint fails.
export function lintCanary(): void {
  // oxlint-disable-next-line typescript/no-floating-promises
  Promise.resolve();
}
// #endregion canary
