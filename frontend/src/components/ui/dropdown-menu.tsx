import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}

interface DropdownMenuProps {
  trigger: (props: {
    onClick: () => void;
    "aria-expanded": boolean;
    "aria-haspopup": "menu";
  }) => ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
}

export function DropdownMenu({ trigger, items, align = "end" }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const visibleItems = items.filter((menuItem) => !menuItem.hidden);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const triggerElement = triggerRef.current;
      const menuElement = menuRef.current;
      if (!triggerElement || !menuElement) return;
      const triggerRect = triggerElement.getBoundingClientRect();
      const menuRect = menuElement.getBoundingClientRect();
      const padding = 8;
      const gap = 4;
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      const spaceBelow = Math.max(0, viewportHeight - triggerRect.bottom - gap - padding);
      const spaceAbove = Math.max(0, triggerRect.top - gap - padding);
      const openAbove = menuElement.scrollHeight > spaceBelow && spaceAbove > spaceBelow;
      const maxHeight = Math.min(
        openAbove ? spaceAbove : spaceBelow,
        Math.max(0, viewportHeight - padding * 2),
      );
      const left = align === "end" ? triggerRect.right - menuRect.width : triggerRect.left;
      const menuHeight = Math.min(menuElement.scrollHeight + 2, maxHeight);
      const top = openAbove ? triggerRect.top - gap - menuHeight : triggerRect.bottom + gap;

      menuElement.style.left = `${Math.max(padding, Math.min(left, viewportWidth - menuRect.width - padding))}px`;
      menuElement.style.top = `${Math.max(padding, Math.min(top, viewportHeight - menuHeight - padding))}px`;
      menuElement.style.maxHeight = `${maxHeight}px`;
      menuElement.style.visibility = "visible";
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, align, items]);

  useLayoutEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideMouseDown = (event: MouseEvent) => {
      if (
        !triggerRef.current?.contains(event.target as Node) &&
        !menuRef.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (
        !triggerRef.current?.contains(event.target as Node) &&
        !menuRef.current?.contains(event.target as Node)
      )
        return;
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        const actions = Array.from(
          menuRef.current?.querySelectorAll<HTMLButtonElement>(
            'button[role="menuitem"]:not(:disabled)',
          ) ?? [],
        ).filter((action) => action.getClientRects().length > 0);
        if (!actions.length) return;
        event.preventDefault();
        const currentIndex = actions.indexOf(document.activeElement as HTMLButtonElement);
        const nextIndex =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? actions.length - 1
              : currentIndex === -1
                ? event.key === "ArrowUp"
                  ? actions.length - 1
                  : 0
                : (currentIndex + (event.key === "ArrowDown" ? 1 : -1) + actions.length) %
                  actions.length;
        actions[nextIndex]?.focus();
        return;
      }
      if (event.key !== "Escape" && event.key !== "Tab") return;
      if (event.key === "Escape") event.preventDefault();
      // Resume native Tab navigation from the trigger, not the portal's DOM position.
      triggerRef.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();
      setOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideMouseDown);
    document.addEventListener("keydown", handleMenuKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideMouseDown);
      document.removeEventListener("keydown", handleMenuKeyDown);
    };
  }, [open]);

  if (!visibleItems.length) return null;

  return (
    <div ref={triggerRef} className="relative inline-block">
      {trigger({
        onClick: () => setOpen((wasOpen) => !wasOpen),
        "aria-expanded": open,
        "aria-haspopup": "menu",
      })}
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="fixed z-50 max-w-[calc(100vw-1rem)] min-w-44 overflow-y-auto rounded-lg border border-stone-200 bg-white py-1 shadow-lg"
            style={{ visibility: "hidden" }}
          >
            {visibleItems.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-stone-50 disabled:opacity-50",
                  item.danger ? "text-red-600" : "text-stone-700",
                )}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>,
          triggerRef.current?.closest("dialog") ?? document.body,
        )}
    </div>
  );
}
