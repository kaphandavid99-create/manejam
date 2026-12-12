import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4", className)} aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.1h6.5c-.1 1.1-.8 2.7-2.4 3.8l-.02.15 3.5 2.7.24.02c2.2-2 3.5-5 3.5-8.6z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-2.9c-1 .7-2.4 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5l-.14.01-3.6 2.8-.05.13C3.4 21.3 7.4 24 12 24z" />
      <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.7.4-2.4l-.01-.16-3.7-2.9-.12.06C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4-3.1z" />
      <path fill="#EA4335" d="M12 4.6c1.8 0 3 .8 3.7 1.4l2.7-2.6C17.9 1.7 15.2 0 12 0 7.4 0 3.4 2.7 1.2 6.7l4 3.1c1-2.9 3.7-5.2 6.8-5.2z" />
    </svg>
  );
}

export function GoogleAuthButton({ next, className }: { next?: string; className?: string }) {
  const params = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <a
      href={`/api/auth/google${params}`}
      className={cn(buttonVariants({ size: "lg" }), "w-full gap-2.5", className)}
    >
      <GoogleIcon />
      Continue with Google
    </a>
  );
}
