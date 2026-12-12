"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { acceptInvitation } from "@/app/invite/[token]/actions";

export function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await acceptInvitation(token);
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          router.push("/dashboard");
          router.refresh();
        })
      }
    >
      {pending ? "Joining…" : "Accept invitation"}
    </Button>
  );
}
