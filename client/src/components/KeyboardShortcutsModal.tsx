import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Keyboard } from "lucide-react";

const SHORTCUT_GROUPS = [
  {
    label: "Navigation",
    shortcuts: [
      { keys: ["⌘/Ctrl", "K"], desc: "Open command palette" },
      { keys: ["⌘/Ctrl", "N"], desc: "New conversation" },
      { keys: ["?"], desc: "Show keyboard shortcuts" },
    ],
  },
  {
    label: "Chat",
    shortcuts: [
      { keys: ["Enter"], desc: "Send message" },
      { keys: ["Shift", "Enter"], desc: "New line in message" },
      { keys: ["Esc"], desc: "Close dialog / cancel" },
    ],
  },
  {
    label: "Voice",
    shortcuts: [
      { keys: ["Say: Stop"], desc: "Stop TTS playback" },
      { keys: ["Say: Repeat"], desc: "Re-read last response" },
      { keys: ["Say: Slower"], desc: "Decrease playback speed" },
      { keys: ["Say: Faster"], desc: "Increase playback speed" },
    ],
  },
];

interface KeyboardShortcutsModalProps {
  open?: boolean;
  onClose?: () => void;
}

export function KeyboardShortcutsModal({ open: controlledOpen, onClose }: KeyboardShortcutsModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't trigger when typing in inputs
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (isControlled) {
          // Let parent handle
        } else {
          setInternalOpen((prev) => !prev);
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isControlled]);

  const handleClose = () => {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="bg-[#0d0d1a] border border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <Keyboard className="w-4 h-4 text-cyan-400" />
            Keyboard Shortcuts
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-5 pt-1">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="text-xs font-semibold text-white/35 uppercase tracking-wider mb-2">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.shortcuts.map((shortcut, i) => (
                  <div key={i} className="flex items-center justify-between py-1.5">
                    <span className="text-sm text-white/60">{shortcut.desc}</span>
                    <div className="flex items-center gap-1">
                      {shortcut.keys.map((key, ki) => (
                        <span key={ki} className="flex items-center gap-1">
                          <kbd className="px-2 py-0.5 text-xs bg-white/8 border border-white/12 rounded text-white/65 font-mono whitespace-nowrap">
                            {key}
                          </kbd>
                          {ki < shortcut.keys.length - 1 && (
                            <span className="text-white/25 text-xs">+</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-white/25 pt-2 border-t border-white/8">
          Press <kbd className="px-1 py-0.5 text-xs bg-white/8 border border-white/12 rounded font-mono">?</kbd> anywhere to toggle this panel
        </p>
      </DialogContent>
    </Dialog>
  );
}
