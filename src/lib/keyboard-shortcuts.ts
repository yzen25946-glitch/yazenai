import { useEffect } from "react";

/**
 * Desktop keyboard shortcuts. Ctrl/Cmd+N starts a fresh conversation; Escape closes
 * whatever the app itself keeps open. Radix dialogs and drawers already close themselves
 * on Escape, so onEscape covers the ones this app controls directly.
 */

type KeyCombo = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/** True for Ctrl+N or Cmd+N with no extra modifier, so typing "n" is never captured. */
export function isNewChatShortcut(event: KeyCombo): boolean {
  return (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === "n"
  );
}

export type ChatShortcutHandlers = {
  onNewChat: () => void;
  onEscape?: (() => void) | undefined;
};

/** Listens on the window for the whole time the calling component is mounted. */
export function useChatShortcuts({ onNewChat, onEscape }: ChatShortcutHandlers) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isNewChatShortcut(event)) {
        event.preventDefault();
        onNewChat();
        return;
      }
      if (event.key === "Escape") onEscape?.();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onNewChat, onEscape]);
}