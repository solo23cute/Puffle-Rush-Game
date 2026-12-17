/**
 * Pause an active run when the app moves into the background.
 * Returns false when there is no active run to interrupt.
 */
export function pauseForBackground({ game, audio }) {
  if (!game || game.state !== 'playing') return false;
  game.togglePause();
  audio?.pauseMusic?.();
  game.setJumpHeld?.(false);
  game.releaseFollow?.();
  return true;
}
