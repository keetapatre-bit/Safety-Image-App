import nodemailer from "nodemailer";
import { metric } from "@vercel/functions";
import { EmailSendResult, RedemptionOrder, SafetyRecord } from "@/types/safety";
import { DEFAULT_ADMIN_NOTIFY_EMAIL } from "@/lib/shop-store";

export function getAdminNotifyEmail(): string {
  return process.env.ADMIN_NOTIFY_EMAIL?.trim() || DEFAULT_ADMIN_NOTIFY_EMAIL;
}

export function getEmailProvider(): "resend" | "smtp" | "none" {
  if (process.env.RESEND_API_KEY?.trim()) {
    return "resend";
  }
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return "smtp";
  }
  return "none";
}

function getAppBaseUrl(): string {
  if (process.env.APP_BASE_URL?.trim()) {
    return process.env.APP_BASE_URL.trim().replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`;
  }
  if (process.env.VERCEL_URL?.trim()) {
    return `https://${process.env.VERCEL_URL.trim()}`;
  }
  return "https://safety-image-app.vercel.app";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function buildNotificationEmail(
  record: SafetyRecord,
  trigger: "submitted" | "reassigned"
): { subject: string; html: string; text: string } {
  const appUrl = getAppBaseUrl();
  const assigneeDisplay =
    record.assigneeName?.trim() || record.assigneeEmail?.trim() || "ผู้รับผิดชอบ";
  const prefix =
    trigger === "reassigned"
      ? "มอบหมายผู้รับผิดชอบความปลอดภัย"
      : "แจ้งเรื่องความปลอดภัยใหม่";

  const subject = `[Safety Image] ${prefix} — แผนก ${record.department} (โดย ${record.owner})`;

  const hasHttpPhoto =
    record.photoUrl.startsWith("http://") ||
    record.photoUrl.startsWith("https://");

  const statusColor =
    record.status === "Finish"
      ? "#10b981"
      : record.status === "In progress"
      ? "#f59e0b"
      : "#ef4444";

  const html = `
<!DOCTYPE html>
<html lang="th">
<body style="margin:0;padding:24px;background:#f0f9ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Thai',sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:2px solid #bae6fd;box-shadow:0 8px 24px rgba(15,23,42,0.08);">
    <div style="background:linear-gradient(135deg,#0284c7,#10b981);padding:22px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.5px;opacity:0.9;">🛡️ SAFETY IMAGE NOTIFICATION</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">${escapeHtml(prefix)}</h1>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
        เรียน <strong>${escapeHtml(assigneeDisplay)}</strong>,<br/>
        มีรายการกิจกรรมความปลอดภัยที่ระบุให้คุณเป็นผู้รับผิดชอบ รายละเอียดดังนี้:
      </p>

      <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;margin-bottom:16px;font-size:13px;">
        <tr>
          <td style="padding:10px 14px;color:#64748b;font-weight:700;width:130px;border-bottom:1px solid #e2e8f0;">แผนก</td>
          <td style="padding:10px 14px;font-weight:700;color:#0369a1;border-bottom:1px solid #e2e8f0;">${escapeHtml(record.department)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">เดือน</td>
          <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">${escapeHtml(record.month)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">ผู้แจ้ง / เจ้าของผลงาน</td>
          <td style="padding:10px 14px;font-weight:700;border-bottom:1px solid #e2e8f0;">${escapeHtml(record.owner)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#64748b;font-weight:700;">สถานะปัจจุบัน</td>
          <td style="padding:10px 14px;">
            <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${statusColor};color:#ffffff;font-weight:700;font-size:12px;">
              ${escapeHtml(record.status)}
            </span>
          </td>
        </tr>
      </table>

      <div style="margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:6px;">📝 รายละเอียดรูปภาพ / เหตุการณ์</div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.6;white-space:pre-line;">
          ${escapeHtml(record.description)}
        </div>
      </div>

      ${
        record.correctiveAction
          ? `<div style="margin-bottom:16px;">
              <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:6px;">💡 ข้อเสนอแนะ / การแก้ไข</div>
              <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.6;white-space:pre-line;">
                ${escapeHtml(record.correctiveAction)}
              </div>
            </div>`
          : ""
      }

      ${
        hasHttpPhoto
          ? `<div style="margin-bottom:20px;">
              <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:6px;">📷 รูปภาพประกอบ</div>
              <a href="${escapeHtml(record.photoUrl)}" target="_blank" rel="noreferrer">
                <img src="${escapeHtml(record.photoUrl)}" alt="รูปภาพกิจกรรมความปลอดภัย" style="max-width:100%;max-height:320px;border-radius:12px;border:1px solid #e2e8f0;display:block;" />
              </a>
            </div>`
          : record.photoUrl
          ? `<div style="margin-bottom:16px;font-size:13px;color:#b45309;font-weight:700;">ประเภทหลักฐาน: ${escapeHtml(record.photoUrl)}</div>`
          : ""
      }

      <div style="text-align:center;margin-top:24px;">
        <a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#f59e0b;color:#451a03;text-decoration:none;font-weight:800;font-size:14px;padding:12px 24px;border-radius:14px;">
          เปิดดูรายการในแอป Safety Image →
        </a>
      </div>
    </div>
    <div style="background:#f8fafc;padding:14px 24px;text-align:center;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;">
      อีเมลนี้ส่งอัตโนมัติจากระบบ Safety Image Promotion Activities
    </div>
  </div>
</body>
</html>`;

  const text = [
    `${prefix}`,
    `ผู้รับผิดชอบ: ${assigneeDisplay}`,
    `แผนก: ${record.department}`,
    `เดือน: ${record.month}`,
    `ผู้แจ้ง: ${record.owner}`,
    `สถานะ: ${record.status}`,
    `รายละเอียด: ${record.description}`,
    record.correctiveAction ? `ข้อเสนอแนะ/การแก้ไข: ${record.correctiveAction}` : "",
    hasHttpPhoto ? `ลิงก์รูปภาพ: ${record.photoUrl}` : "",
    `เปิดดูในแอป: ${appUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export async function sendAssigneeNotificationEmail(
  record: SafetyRecord,
  trigger: "submitted" | "reassigned"
): Promise<EmailSendResult> {
  const recipient = (record.assigneeEmail ?? "").trim();
  const provider = getEmailProvider();

  if (!recipient) {
    return { attempted: false, sent: false, provider };
  }

  if (!isValidEmail(recipient)) {
    return {
      attempted: true,
      sent: false,
      provider,
      recipient,
      error: "รูปแบบอีเมลผู้รับผิดชอบไม่ถูกต้อง",
    };
  }

  if (provider === "none") {
    return {
      attempted: false,
      sent: false,
      provider: "none",
      recipient,
      error:
        "ยังไม่ได้ตั้งค่าระบบส่งอีเมล (RESEND_API_KEY หรือ SMTP_HOST/USER/PASS) ใน Vercel",
    };
  }

  const { subject, html, text } = buildNotificationEmail(record, trigger);

  try {
    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY!.trim();
      const fromAddress =
        process.env.EMAIL_FROM?.trim() ||
        "Safety Image <onboarding@resend.dev>";

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipient],
          subject,
          html,
          text,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Resend API error (${res.status}): ${errBody}`);
      }

      metric("safety.email.sent", 1, { outcome: "success", provider: "resend" });
      return { attempted: true, sent: true, provider: "resend", recipient };
    }

    // SMTP via Nodemailer (works with Microsoft 365 / Outlook, Gmail, or Company SMTP)
    const port = Number(process.env.SMTP_PORT || "587");
    const secure =
      process.env.SMTP_SECURE === "true" || port === 465;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim(),
      },
    });

    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `Safety Image <${process.env.SMTP_USER!.trim()}>`;

    await transporter.sendMail({
      from: fromAddress,
      to: recipient,
      subject,
      text,
      html,
    });

    metric("safety.email.sent", 1, { outcome: "success", provider: "smtp" });
    return { attempted: true, sent: true, provider: "smtp", recipient };
  } catch (err) {
    metric("safety.email.sent", 1, { outcome: "error", provider });
    const message =
      err instanceof Error ? err.message : "ไม่สามารถส่งอีเมลแจ้งเตือนได้";
    return {
      attempted: true,
      sent: false,
      provider,
      recipient,
      error: message,
    };
  }
}

async function sendGenericEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const recipient = params.to.trim();
  const provider = getEmailProvider();
  if (!recipient || !isValidEmail(recipient)) {
    return { attempted: false, sent: false, provider, recipient };
  }
  if (provider === "none") {
    return {
      attempted: false,
      sent: false,
      provider: "none",
      recipient,
      error: "ยังไม่ได้ตั้งค่า RESEND_API_KEY หรือ SMTP ใน Vercel",
    };
  }

  try {
    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY!.trim();
      const fromAddress =
        process.env.EMAIL_FROM?.trim() ||
        "Safety Image <onboarding@resend.dev>";

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipient],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Resend API error (${res.status}): ${errBody}`);
      }
      metric("safety.email.sent", 1, { outcome: "success", provider: "resend" });
      return { attempted: true, sent: true, provider: "resend", recipient };
    }

    const port = Number(process.env.SMTP_PORT || "587");
    const secure = process.env.SMTP_SECURE === "true" || port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim(),
      },
    });
    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `Safety Image <${process.env.SMTP_USER!.trim()}>`;
    await transporter.sendMail({
      from: fromAddress,
      to: recipient,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    metric("safety.email.sent", 1, { outcome: "success", provider: "smtp" });
    return { attempted: true, sent: true, provider: "smtp", recipient };
  } catch (err) {
    metric("safety.email.sent", 1, { outcome: "error", provider });
    return {
      attempted: true,
      sent: false,
      provider,
      recipient,
      error: err instanceof Error ? err.message : "ส่งอีเมลแจ้งเตือนไม่สำเร็จ",
    };
  }
}

export async function sendAdminPendingScoreEmail(
  record: SafetyRecord
): Promise<EmailSendResult> {
  const adminEmail = getAdminNotifyEmail();
  const appUrl = getAppBaseUrl();
  const subject = `[Safety Image] มีเรื่องใหม่รอ Admin ให้คะแนน — ${record.owner} (${record.department})`;
  const html = `
<!DOCTYPE html>
<html lang="th">
<body style="margin:0;padding:24px;background:#f5f3ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Thai',sans-serif;color:#0f172a;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:2px solid #ddd6fe;">
    <div style="background:linear-gradient(135deg,#7c3aed,#ec4899);padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;">🛡️ ADMIN ALERT • รอตรวจให้คะแนน</div>
      <h1 style="margin:6px 0 0;font-size:19px;font-weight:800;">มีผลงานความปลอดภัยใหม่ส่งเข้ามา!</h1>
    </div>
    <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 12px;"><strong>ผู้ส่งผลงาน:</strong> ${escapeHtml(record.owner)} (${escapeHtml(record.department)})</p>
      <p style="margin:0 0 12px;"><strong>เดือน:</strong> ${escapeHtml(record.month)}</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:16px;white-space:pre-line;">
        ${escapeHtml(record.description)}
      </div>
      <div style="text-align:center;">
        <a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:800;padding:12px 22px;border-radius:14px;">
          เข้าหน้า Admin เพื่อตรวจให้คะแนน →
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;
  const text = `มีผลงานใหม่รอ Admin ตรวจให้คะแนน\nผู้ส่ง: ${record.owner} (${record.department})\nเดือน: ${record.month}\nรายละเอียด: ${record.description}\nเปิดแอป: ${appUrl}`;
  return sendGenericEmail({ to: adminEmail, subject, html, text });
}

export async function sendAdminRedemptionEmail(
  order: RedemptionOrder
): Promise<EmailSendResult> {
  const adminEmail = getAdminNotifyEmail();
  const appUrl = getAppBaseUrl();
  const isVip = Boolean(order.championGrantId);
  const subject = isVip
    ? `[Safety Image] 👑 แชมป์ประจำเดือนขอเลือกรางวัลใหญ่พิเศษ — ${order.userName}`
    : `[Safety Image] 🛒 คำขอแลกของรางวัลใหม่รออนุมัติ — ${order.userName} (${order.totalCost} คะแนน)`;

  const itemsHtml = order.items
    .map(
      (it) =>
        `<li style="margin:6px 0;"><strong>${escapeHtml(it.name)}</strong> × ${it.qty} ${
          it.tier === "special"
            ? '<span style="color:#b45309;font-weight:700;">(👑 ใช้สิทธิ์แชมป์ประจำเดือน)</span>'
            : `(${it.cost * it.qty} คะแนน)`
        }</li>`
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html lang="th">
<body style="margin:0;padding:24px;background:#fffbeb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Thai',sans-serif;color:#0f172a;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:2px solid #fde68a;">
    <div style="background:linear-gradient(135deg,#f59e0b,#ea580c);padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;">🛒 ADMIN ALERT • รออนุมัติแลกของรางวัล</div>
      <h1 style="margin:6px 0 0;font-size:19px;font-weight:800;">${escapeHtml(order.userName)} ส่งคำขอแลกของรางวัล</h1>
    </div>
    <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 8px;"><strong>พนักงาน:</strong> ${escapeHtml(order.userName)} (${escapeHtml(order.department || "-")})</p>
      <p style="margin:0 0 12px;"><strong>คะแนนที่จองไว้:</strong> ${order.totalCost} คะแนน ${isVip ? "+ 👑 สิทธิ์รางวัลใหญ่พิเศษ 1 สิทธิ์" : ""}</p>
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 16px;margin-bottom:18px;">
        <div style="font-weight:700;margin-bottom:6px;">รายการของรางวัลที่ขอแลก:</div>
        <ul style="margin:0;padding-left:20px;">${itemsHtml}</ul>
      </div>
      <div style="text-align:center;">
        <a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#10b981;color:#ffffff;text-decoration:none;font-weight:800;padding:12px 22px;border-radius:14px;">
          เข้าหน้า Admin เพื่อกดอนุมัติ / ปฏิเสธ →
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;
  const text = `มีคำขอแลกของรางวัลรออนุมัติ\nพนักงาน: ${order.userName} (${order.department})\nรายการ: ${order.summary}\nคะแนนที่ใช้: ${order.totalCost} คะแนน\nเปิดแอป: ${appUrl}`;
  return sendGenericEmail({ to: adminEmail, subject, html, text });
}
