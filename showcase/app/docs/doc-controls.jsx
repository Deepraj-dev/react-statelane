"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { Check, ChevronDown, Copy, List, X } from "lucide-react";
import { useState } from "react";

export function CopyCode({ code }) {
  const [feedback, setFeedback] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback("Copied");
    } catch {
      setFeedback("Select the code to copy it.");
    }
  }
  const copied = feedback === "Copied";
  const Icon = copied ? Check : Copy;
  return (
    <div className="copy-control">
      <span role="status" className="copy-status">{feedback && <span key={feedback}>{feedback}</span>}</span>
      <button type="button" onClick={copy} aria-label="Copy code"><Icon key={String(copied)} size={15} aria-hidden="true" /></button>
    </div>
  );
}

export function InstallTabs({ npm, pnpm }) {
  return (
    <Tabs.Root defaultValue="npm" className="install-tabs">
      <Tabs.List aria-label="Package manager">
        <Tabs.Trigger value="npm">npm</Tabs.Trigger>
        <Tabs.Trigger value="pnpm">pnpm</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="npm">{npm}</Tabs.Content>
      <Tabs.Content value="pnpm">{pnpm}</Tabs.Content>
    </Tabs.Root>
  );
}

export function MobileDocsNavigation({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="docs-mobile-nav">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className="mobile-docs-trigger">
          <List size={18} aria-hidden="true" /> Browse docs <ChevronDown size={15} aria-hidden="true" />
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="docs-dialog-overlay" />
          <Dialog.Content className="docs-dialog" aria-describedby={undefined}>
            <div className="docs-dialog-header">
              <Dialog.Title>Documentation</Dialog.Title>
              <Dialog.Close aria-label="Close navigation"><X size={20} aria-hidden="true" /></Dialog.Close>
            </div>
            <div onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
            }}>{children}</div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
