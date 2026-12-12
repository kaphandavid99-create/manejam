import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center", className)}>
      <Image
        src="/img.jpeg"
        alt="Manejam Logo"
        width={150}
        height={50}
        priority
        className="h-12 w-auto rounded-lg shadow-md shadow-foreground/10"
      />
    </Link>
  );
}
