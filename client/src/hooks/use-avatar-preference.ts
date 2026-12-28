import { useSyncExternalStore } from "react";
import { z } from "zod";

const avatarSchema = z.enum(["female", "male"]);
type AvatarStyle = z.infer<typeof avatarSchema>;

class AvatarPreference {
  private static readonly key = "docuagent:user_gender";
  private static readonly fallback: AvatarStyle = "female";
  private readonly listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      this.listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };

  readonly read = (): AvatarStyle => {
    const stored = window.localStorage.getItem(AvatarPreference.key)?.replaceAll('"', "");
    return avatarSchema.catch(AvatarPreference.fallback).parse(stored);
  };

  readonly readOnServer = (): AvatarStyle => AvatarPreference.fallback;

  readonly write = (value: string) => {
    const style = avatarSchema.parse(value);
    window.localStorage.setItem(AvatarPreference.key, JSON.stringify(style));
    this.listeners.forEach((listener) => listener());
  };
}

const preference = new AvatarPreference();

export function useAvatarPreference() {
  const avatar = useSyncExternalStore(
    preference.subscribe,
    preference.read,
    preference.readOnServer,
  );
  return { avatar, setAvatar: preference.write };
}
