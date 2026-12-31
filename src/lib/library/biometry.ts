// Face ID (or Touch ID) for the hidden books, through a small plugin of the app (SceneDelegate.swift):
// the key of the hidden books is kept in the iOS Keychain, readable only after Face ID.
// In a browser there is no Face ID: everything answers "not available".
import { Capacitor, registerPlugin } from "@capacitor/core";

interface BiometryPlugin {
  status(): Promise<{ available: boolean; kind: "faceID" | "touchID" | "opticID" | "none" }>;
  save(o: { secret: string }): Promise<void>;
  unlock(o: { reason: string }): Promise<{ secret: string }>;
  remove(): Promise<void>;
  owner(o: { reason: string }): Promise<{ result: OwnerResult }>;
}

/** "ok": the owner confirmed; "failed": cancelled or wrong; "none": the device has no lock to ask */
export type OwnerResult = "ok" | "failed" | "none";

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
  /** The owner of the device (code, Face ID, fingerprint; Mac password, Windows Hello). */
  async owner(reason: string): Promise<OwnerResult> {
    const desktop = (
      window as unknown as { librariumDesktop?: { owner?: (r: string) => Promise<OwnerResult> } }
    ).librariumDesktop;
    try {
      if (desktop?.owner) return await desktop.owner(reason);
      return native ? (await native.owner({ reason })).result : "none";
    } catch {
      return "failed";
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
