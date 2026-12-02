// What every screen needs from the app shell: reloading the lists on screen, showing a short message, and
// running a change against the backend.
export interface AppActions {
  /** Reloads every list on screen (after a change, or when another device changed something). */
  bump: () => void;
  /** Shows a short message at the bottom of the screen. */
  flash: (message: string) => void;
  /** Runs a change. On success shows `success` and reloads; on failure shows the server's message. */
  act: (run: () => Promise<unknown>, success?: string) => Promise<boolean>;
}
