"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";

export type Notification = {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  timestamp: Date;
  read?: boolean;
};

const notificationColors = {
  info: "bg-blue-50 border-blue-200 text-blue-900",
  success: "bg-green-50 border-green-200 text-green-900",
  warning: "bg-yellow-50 border-yellow-200 text-yellow-900",
  error: "bg-red-50 border-red-200 text-red-900",
};

export function RealtimeNotification({ notification, onDismiss }: {
  notification: Notification;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div className={`flex items-start gap-3 rounded-lg border p-4 ${notificationColors[notification.type]}`}>
      <Bell className="size-5 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="font-medium">{notification.title}</p>
        <p className="mt-1 text-sm opacity-90">{notification.message}</p>
      </div>
      <button onClick={onDismiss} className="ml-2 flex-shrink-0">
        <X className="size-4" />
      </button>
    </div>
  );
}

export function NotificationStack() {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  // Simulate real-time updates (replace with actual WebSocket or polling)
  useEffect(() => {
    // This can be replaced with actual real-time data from API
    const interval = setInterval(() => {
      // Check for new updates every 30 seconds
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
      {notifications.map((notification) => (
        <RealtimeNotification
          key={notification.id}
          notification={notification}
          onDismiss={() => removeNotification(notification.id)}
        />
      ))}
    </div>
  );
}

// Hook to use notifications globally
export function useNotification() {
  return {
    addNotification: (notification: Omit<Notification, "id" | "timestamp">) => {
      // This would need to be connected to a global state management
      console.log("Notification:", notification);
    },
  };
}
