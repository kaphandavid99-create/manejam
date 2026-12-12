"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markAllNotificationsRead, markNotificationRead } from "@/components/layout/notification-actions";

export type NotificationItem = { id: string; title: string; body: string; href: string; unread: boolean; when: string };

export function NotificationBell({ items, unread }: { items: NotificationItem[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label="Notifications" onClick={() => setOpen((o) => !o)}>
        <Bell className="size-4" />
      </Button>
      {unread > 0 && <span className="pointer-events-none absolute -right-0.5 -top-0.5 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-white">{unread > 9 ? "9+" : unread}</span>}
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border bg-popover p-2 text-sm shadow-lg">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="font-medium">Notifications</span>
            {unread > 0 && <button type="button" className="text-xs text-muted-foreground underline" onClick={async () => { await markAllNotificationsRead(); }}>Mark all read</button>}
          </div>
          {items.length === 0 ? <p className="px-2 py-6 text-center text-muted-foreground">You&apos;re all caught up.</p> : (
            <ul className="max-h-96 overflow-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`w-full rounded-lg px-2 py-2 text-left hover:bg-muted ${n.unread ? "" : "opacity-60"}`}
                    onClick={async () => {
                      if (n.unread) await markNotificationRead(n.id);
                      setOpen(false);
                      if (n.href) router.push(n.href);
                    }}
                  >
                    <p className="font-medium">{n.title}</p>
                    {n.body && <p className="text-xs text-muted-foreground">{n.body}</p>}
                    <p className="text-[11px] text-muted-foreground">{n.when}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
