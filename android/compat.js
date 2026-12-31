// Colyseus initializes a cleanup registry even for input-only codecs.
// DuoVerse never creates StateViews. Keep this fallback local to the bundle.
export const FinalizationRegistry =
  globalThis.FinalizationRegistry ??
  class {
    register() {}
    unregister() {
      return false;
    }
  };
