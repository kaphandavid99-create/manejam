import { db } from "@/lib/db";
import { uploadFile, generateKey, deleteFile } from "./r2";

/**
 * Upload a user avatar and update the User record
 */
export async function uploadUserAvatar(
  userId: string,
  file: File | Buffer,
  mimeType: string
): Promise<string> {
  // Delete old avatar if exists
  const user = await db.user.findUnique({ where: { id: userId } });
  if (user?.imageUrl) {
    try {
      // Extract key from URL if it's an R2 URL
      const key = user.imageUrl.split("/").pop();
      if (key) {
        await deleteFile(key);
      }
    } catch (error) {
      console.error("Failed to delete old avatar:", error);
    }
  }

  // Upload new avatar
  const key = generateKey("avatars", `user-${userId}`);
  const buffer = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());
  const publicUrl = await uploadFile(key, buffer, mimeType);

  // Update user record
  await db.user.update({
    where: { id: userId },
    data: { imageUrl: publicUrl },
  });

  return publicUrl;
}

/**
 * Upload an organization logo and update the Organization record
 */
export async function uploadOrganizationLogo(
  organizationId: string,
  file: File | Buffer,
  mimeType: string
): Promise<string> {
  // Delete old logo if exists
  const org = await db.organization.findUnique({ where: { id: organizationId } });
  if (org?.logoUrl) {
    try {
      const key = org.logoUrl.split("/").pop();
      if (key) {
        await deleteFile(key);
      }
    } catch (error) {
      console.error("Failed to delete old logo:", error);
    }
  }

  // Upload new logo
  const key = generateKey("logos", `org-${organizationId}`);
  const buffer = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());
  const publicUrl = await uploadFile(key, buffer, mimeType);

  // Update organization record
  await db.organization.update({
    where: { id: organizationId },
    data: { logoUrl: publicUrl },
  });

  return publicUrl;
}

/**
 * Upload a student photo and update the Student record
 */
export async function uploadStudentPhoto(
  studentId: string,
  file: File | Buffer,
  mimeType: string
): Promise<string> {
  const student = await db.student.findUnique({ where: { id: studentId } });
  if (student?.photoUrl) {
    try {
      const key = student.photoUrl.split("/").pop();
      if (key) {
        await deleteFile(key);
      }
    } catch (error) {
      console.error("Failed to delete old photo:", error);
    }
  }

  const key = generateKey("students", `student-${studentId}`);
  const buffer = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());
  const publicUrl = await uploadFile(key, buffer, mimeType);

  await db.student.update({
    where: { id: studentId },
    data: { photoUrl: publicUrl },
  });

  return publicUrl;
}

/**
 * Upload a teacher photo and update the Teacher record
 */
export async function uploadTeacherPhoto(
  teacherId: string,
  file: File | Buffer,
  mimeType: string
): Promise<string> {
  const teacher = await db.teacher.findUnique({ where: { id: teacherId } });
  if (teacher?.photoUrl) {
    try {
      const key = teacher.photoUrl.split("/").pop();
      if (key) {
        await deleteFile(key);
      }
    } catch (error) {
      console.error("Failed to delete old photo:", error);
    }
  }

  const key = generateKey("teachers", `teacher-${teacherId}`);
  const buffer = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());
  const publicUrl = await uploadFile(key, buffer, mimeType);

  await db.teacher.update({
    where: { id: teacherId },
    data: { photoUrl: publicUrl },
  });

  return publicUrl;
}

/**
 * Upload a product image and update the Product record
 */
export async function uploadProductImage(
  productId: string,
  file: File | Buffer,
  mimeType: string
): Promise<string> {
  const product = await db.product.findUnique({ where: { id: productId } });
  if (product?.imageUrl) {
    try {
      const key = product.imageUrl.split("/").pop();
      if (key) {
        await deleteFile(key);
      }
    } catch (error) {
      console.error("Failed to delete old image:", error);
    }
  }

  const key = generateKey("products", `product-${productId}`);
  const buffer = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());
  const publicUrl = await uploadFile(key, buffer, mimeType);

  await db.product.update({
    where: { id: productId },
    data: { imageUrl: publicUrl },
  });

  return publicUrl;
}
