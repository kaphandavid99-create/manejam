"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownTimerProps {
  closesAt: string | null;
}

export function CountdownTimer({ closesAt }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);

  useEffect(() => {
    if (!closesAt) return;

    const targetDate = new Date(closesAt).getTime();
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const difference = targetDate - now;

      if (difference <= 0) {
        clearInterval(interval);
        setTimeLeft(null);
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds });
    }, 1000);

    return () => clearInterval(interval);
  }, [closesAt]);

  if (!timeLeft) return null;

  return (
    <div className="flex items-center gap-2 text-sm">
      <Clock className="size-4 text-muted-foreground" />
      <span className="font-medium text-muted-foreground">Voting ends in:</span>
      <div className="flex gap-1">
        {timeLeft.days > 0 && (
          <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold">
            {timeLeft.days}d
          </span>
        )}
        <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold">
          {timeLeft.hours}h
        </span>
        <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold">
          {timeLeft.minutes}m
        </span>
        <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold">
          {timeLeft.seconds}s
        </span>
      </div>
    </div>
  );
}
