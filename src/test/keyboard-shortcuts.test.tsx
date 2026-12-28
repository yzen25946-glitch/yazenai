import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { isNewChatShortcut, useChatShortcuts } from "@/lib/keyboard-shortcuts";

function Harness({ onNewChat, onEscape }: { onNewChat: () => void; onEscape?: () => void }) {
  useChatShortcuts({ onNewChat, onEscape });
  return <p>Yzen</p>;
}

const press = (init: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(event);
  return event;
};

describe("desktop keyboard shortcuts", () => {
  it("starts a new chat on Ctrl+N and stops the browser opening its own window", () => {
    const onNewChat = vi.fn();
    render(<Harness onNewChat={onNewChat} />);

    const event = press({ key: "n", ctrlKey: true });

    expect(onNewChat).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves a plain n keystroke to the textarea", () => {
    const onNewChat = vi.fn();
    render(<Harness onNewChat={onNewChat} />);

    press({ key: "n" });

    expect(onNewChat).not.toHaveBeenCalled();
  });

  it("closes what is open on Escape", () => {
    const onEscape = vi.fn();
    render(<Harness onNewChat={vi.fn()} onEscape={onEscape} />);

    press({ key: "Escape" });

    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("does not treat Ctrl+Shift+N as a new chat", () => {
    expect(
      isNewChatShortcut({ key: "n", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false }),
    ).toBe(false);
  });
});