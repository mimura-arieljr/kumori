// Some browsers throw on localStorage access (privacy settings).
export function safeStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
