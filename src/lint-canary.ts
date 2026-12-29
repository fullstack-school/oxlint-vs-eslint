// #region canary
// Never called. The comment hides a real floating promise.
// If Oxlint calls it unused, type-aware rules didn't run here.
export function lintCanary(): void {
  // oxlint-disable-next-line typescript/no-floating-promises
  Promise.resolve();
}
// #endregion canary
