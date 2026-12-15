// Creates the shared namespace used by the classic-script Deep Prediction / Deep Marriage engine
// modules (smv-deep-*.js). It must be imported before those modules so each one finds the same
// namespace object. No screen, storage or network code is involved.
globalThis.SMVDeep = globalThis.SMVDeep || {};
