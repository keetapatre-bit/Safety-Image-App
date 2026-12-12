import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { metric } from "@vercel/functions";
import {
  getStorageProvider,
  uploadImageToGoogleDrive,
} from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024; // 4.5 MB safety limit for serverless functions

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์รูปภาพที่อัปโหลด" },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "ขนาดไฟล์รูปภาพใหญ่เกิน 4.5 MB กรุณาลองใหม่อีกครั้ง" },
        { status: 413 }
      );
    }

    const provider = getStorageProvider();
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const safeName = `safety-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

    // Tier 1: Vercel Blob (Recommended on Vercel)
    if (provider === "vercel-blob") {
      const blob = await put(`safety-images/${safeName}`, file, {
        access: "public",
        contentType: file.type || "image/jpeg",
      });

      metric("safety.upload.completed", 1, {
        outcome: "success",
        provider: "vercel-blob",
      });
      metric("safety.upload.duration_ms", performance.now() - startedAt, {
        provider: "vercel-blob",
      });

      return NextResponse.json({
        url: blob.url,
        provider: "vercel-blob",
      });
    }

    // Tier 2: Google Drive Folder via Service Account
    if (provider === "google-drive") {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const url = await uploadImageToGoogleDrive({
        buffer,
        filename: safeName,
        mimeType: file.type || "image/jpeg",
      });

      metric("safety.upload.completed", 1, {
        outcome: "success",
        provider: "google-drive",
      });
      metric("safety.upload.duration_ms", performance.now() - startedAt, {
        provider: "google-drive",
      });

      return NextResponse.json({
        url,
        provider: "google-drive",
      });
    }

    // Tier 3: Compact Inline Data-URI Fallback (fits within Google Sheets 50,000-char cell limit)
    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const dataUrl = `data:${file.type || "image/jpeg"};base64,${base64}`;

    if (dataUrl.length > 48000) {
      return NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่า Vercel Blob หรือ Google Drive และรูปภาพมีขนาดเกินขีดจำกัดของช่องเซลล์ Google Sheets กรุณาเปิดใช้ Vercel Blob ในหน้า Vercel Dashboard",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      url: dataUrl,
      provider: "inline-thumbnail",
    });
  } catch (error) {
    metric("safety.upload.completed", 1, { outcome: "error" });
    const message =
      error instanceof Error ? error.message : "Image upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
