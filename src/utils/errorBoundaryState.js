export const createInitialErrorBoundaryState = (resetKey) => ({
  hasError: false,
  retryAttempt: 0,
  prevResetKey: resetKey,
});

export const resolveErrorBoundaryDerivedState = (nextProps, prevState) => {
  if (!nextProps || !prevState) return null;
  if (nextProps.resetKey !== prevState.prevResetKey) {
    return {
      hasError: false,
      retryAttempt: 0,
      prevResetKey: nextProps.resetKey,
    };
  }
  return null;
};
