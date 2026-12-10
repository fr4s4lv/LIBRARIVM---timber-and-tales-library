// Face ID (or Touch ID) for the hidden books, through a small plugin of the app (SceneDelegate.swift):
// the key of the hidden books is kept in the iOS Keychain, readable only after Face ID.
// In a browser there is no Face ID: everything answers "not available".
import { Capacitor, registerPlugin } from "@capacitor/core";

interface BiometryPlugin {
  status(): Promise<{ available: boolean; kind: "faceID" | "touchID" | "opticID" | "none" }>;
  save(o: { secret: string }): Promise<void>;
  unlock(o: { reason: string }): Promise<{ secret: string }>;
  remove(): Promise<void>;
}

const native = Capacitor.isNativePlatform()
  ? registerPlugin<BiometryPlugin>("VaultBiometry")
  : null;

export const biometry = {
  async status(): Promise<{ available: boolean; kind: string }> {
    try {
      return native ? await native.status() : { available: false, kind: "none" };
    } catch {
      return { available: false, kind: "none" };
    }
  },
  async save(secret: string): Promise<boolean> {
    try {
      if (!native) return false;
      await native.save({ secret });
      return true;
    } catch {
      return false;
    }
  },
  /** null when cancelled, failed, or not available */
  async load(reason: string): Promise<string | null> {
    try {
      return native ? (await native.unlock({ reason })).secret : null;
    } catch {
      return null;
    }
  },
  async remove(): Promise<void> {
    try {
      await native?.remove();
    } catch {
      /* nothing to remove */
    }
  },
};
