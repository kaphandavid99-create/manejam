import { apiTenant } from "@/lib/auth/api";
import { type Permission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { rateLimit } from "@/lib/services/rate-limit";
import { uploadFile, generateKey } from "@/lib/storage/r2";

const MAX_BYTES = 2 * 1024 * 1024;
const KINDS: Record<string, Permission> = { logo: "org:manage", student: "students:write", product: "products:write", voting: "voting:write" };

function detectImage(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  return null;
}

export async function POST(req: Request) {
  const endpoint = process.env.R2_ENDPOINT, keyId = process.env.R2_ACCESS_KEY_ID, secret = process.env.R2_SECRET_ACCESS_KEY, bucket = process.env.R2_BUCKET_NAME;
  if (!endpoint || !keyId || !secret || !bucket) {
    return Response.json({ error: "File uploads are not configured. Set R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET_NAME." }, { status: 503 });
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = String(form?.get("kind") ?? "");
  const entityId = String(form?.get("entityId") ?? "");
  const permission = KINDS[kind];
  if (!(file instanceof File) || !permission) return Response.json({ error: "Invalid upload" }, { status: 400 });

  const t = await apiTenant(permission);
  if ("error" in t) return t.error;
  const { organizationId, user } = t;
  if (!rateLimit(`upload:${user.id}`, 20, 60_000)) return Response.json({ error: "Too many uploads. Try again shortly." }, { status: 429 });
  if (file.size === 0 || file.size > MAX_BYTES) return Response.json({ error: "Image must be under 2 MB." }, { status: 413 });

  // Verify ownership of the target before uploading anything.
  if (kind === "student" && !(await db.student.findFirst({ where: { id: entityId, organizationId }, select: { id: true } }))) return Response.json({ error: "Student not found" }, { status: 404 });
  if (kind === "product" && !(await db.product.findFirst({ where: { id: entityId, organizationId }, select: { id: true } }))) return Response.json({ error: "Product not found" }, { status: 404 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImage(bytes);
  if (!mime) return Response.json({ error: "Only JPEG, PNG or WebP images are allowed." }, { status: 415 });

  // Generate unique key for R2
  const r2Key = generateKey(`${organizationId}/${kind}`, file.name);
  
  // Upload to R2
  const buffer = Buffer.from(bytes);
  const publicUrl = await uploadFile(r2Key, buffer, mime);

  await db.fileAsset.create({
    data: { organizationId, uploadedById: user.id, url: publicUrl, publicId: r2Key, filename: file.name.slice(0, 200), mimeType: mime, sizeBytes: file.size, kind, entity: kind, entityId: entityId || null },
  });
  if (kind === "logo") await db.organization.update({ where: { id: organizationId }, data: { logoUrl: publicUrl } });
  if (kind === "student") await db.student.updateMany({ where: { id: entityId, organizationId }, data: { photoUrl: publicUrl } });
  if (kind === "product") await db.product.updateMany({ where: { id: entityId, organizationId }, data: { imageUrl: publicUrl } });
  await logAudit({ organizationId, userId: user.id, action: "file.uploaded", entity: "FileAsset", metadata: { kind } });
  return Response.json({ url: publicUrl });
}
