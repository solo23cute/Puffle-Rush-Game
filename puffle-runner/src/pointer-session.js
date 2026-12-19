/** Track one active touch/pointer session for the runner canvas. */
export function isActivePointer(session, pointerId) {
  return Boolean(
    session && session.activePointer !== null &&
    session.activePointer === pointerId &&
    session.touchStart?.id === pointerId
  );
}

/** Clear held input when a run is interrupted or the app loses focus. */
export function resetPointerSession(session, game) {
  if (!session) return;
  session.touchStart = null;
  session.activePointer = null;
  session.lastTapT = 0;
  game?.setJumpHeld?.(false);
  game?.releaseFollow?.();
}
