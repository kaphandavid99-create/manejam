import { NextRequest, NextResponse } from "next/server";
import { uploadFile, generateKey } from "@/lib/storage/r2";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const prefix = (formData.get("prefix") as string) || "uploads";
    const entity = formData.get("entity") as string | null;
    const entityId = formData.get("entityId") as string | null;
    const kind = (formData.get("kind") as string) || "document";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      return NextResponse.json({ error: "File too large. Max size is 10MB" }, { status: 400 });
    }

    // Get user's organization
    const membership = await db.organizationMember.findFirst({
      where: { userId: user.id, isActive: true },
      include: { organization: true },
    });

    if (!membership) {
      return NextResponse.json({ error: "No organization found" }, { status: 400 });
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Generate unique key
    const key = generateKey(prefix, file.name);

    // Upload to R2
    const publicUrl = await uploadFile(key, buffer, file.type);

    // Save to FileAsset table
    const fileAsset = await db.fileAsset.create({
      data: {
        organizationId: membership.organizationId,
        uploadedById: user.id,
        url: publicUrl,
        publicId: key,
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        kind,
        entity,
        entityId,
      },
    });

    return NextResponse.json({
      success: true,
      url: publicUrl,
      key,
      fileAssetId: fileAsset.id,
      filename: file.name,
      size: file.size,
      type: file.type,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload file" },
      { status: 500 }
    );
  }
}
