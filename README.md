# Safety Image Tracker (Mobile PWA & Web App)

เว็บแอปและแอปมือถือ (Mobile-first PWA ติดตั้งบนหน้าจอ iOS/Android ได้) สำหรับบันทึกและติดตามกิจกรรม **Safety Promotion Activities** โดยจัดการซอร์สโค้ดบน **GitHub**, รันแอปบน **Vercel** (Next.js App Router) และเก็บฐานข้อมูลทั้งหมดใน **Google Sheets**

## ความสามารถหลัก
- **รองรับทั้งมือถือและคอมพิวเตอร์ (PWA):** แถบเมนูด้านล่างบนมือถือ, ปุ่มเปิดกล้องถ่ายรูปโดยตรงพร้อมย่อขนาดภาพอัตโนมัติ และติดตั้งเป็นแอปบนหน้าจอโฮมได้
- **โครงสร้างข้อมูลตรงกับไฟล์ Excel เดิม:**
  - แผนกครบทั้ง **28 แผนก** (`Mill 2` ถึง `Safety`), เดือนไทย **12 เดือน**, สถานะ `Finish` / `In progress` / `Unfinish`
  - สูตรคำนวณคะแนนอัตโนมัติเหมือนเดิมทุกประการ:
    - พฤติกรรมความปลอดภัย/พฤติกรรมเสี่ยง = **+1 คะแนน**
    - สภาพการณ์ที่ไม่ปลอดภัย = **+2 คะแนน**
    - เสนอแนะไอเดีย/กิจกรรม = **+3 คะแนน**
    - โบนัส = **+1 คะแนน**
    - บันทึกสูตร `=IF(F2="ü",1,0)+IF(G2="ü",2,0)+IF(H2="ü",3,0)+IF(I2="ü",1,0)` ลงใน Google Sheet โดยตรง
- **แดชบอร์ดสรุปคะแนน (เทียบเท่า `Sheet2`):** กราฟจัดอันดับคะแนนเจ้าของผลงาน, สรุปผลรายแผนก, อัตราการปิดงาน (Finish %) และส่งออกไฟล์ CSV ภาษาไทย
- **โหมด Demo อัตโนมัติ:** สามารถเปิดดูและทดลองใช้งานบน Vercel ได้ทันทีแม้ยังไม่ได้ใส่คีย์ Google Sheets

---

## โครงสร้างโปรเจกต์

```text
safety-image-tracker/
├── public/
│   └── icon.svg                    # ไอคอนแอป PWA
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── records/            # GET/POST/PATCH/DELETE ข้อมูลใน Google Sheets
│   │   │   ├── upload/             # อัปโหลดรูป (Vercel Blob / Google Drive / Fallback)
│   │   │   └── setup/              # สร้างแท็บและหัวตารางใน Google Sheet อัตโนมัติ
│   │   ├── layout.tsx              # โหลดฟอนต์ Prompt + Meta PWA
│   │   ├── manifest.ts             # Web App Manifest สำหรับติดตั้งบนมือถือ
│   │   └── page.tsx
│   ├── components/
│   │   ├── SafetyAppShell.tsx      # โครงหลัก + Mobile Bottom Nav + Desktop Nav
│   │   ├── RecordForm.tsx          # ฟอร์มถ่ายรูป/บันทึกกิจกรรม + คำนวณคะแนนสด
│   │   ├── RecordList.tsx          # รายการ ค้นหา กรอง และส่งออก CSV
│   │   ├── RecordModal.tsx         # หน้าต่างติดตามงาน/อัปเดตสถานะ/แนบรูปหลังแก้ไข
│   │   ├── DashboardView.tsx       # แดชบอร์ดคะแนนเจ้าของผลงาน & แผนก
│   │   └── SettingsView.tsx        # เช็กสถานะ & กดสร้างหัวตาราง Google Sheet ใน 1 คลิก
│   ├── lib/
│   │   ├── google-sheets.ts        # เชื่อมต่อ Google Sheets API & Google Drive API
│   │   ├── demo-store.ts           # ข้อมูลตัวอย่างจากไฟล์ Jun เมื่อยังไม่ต่อ Sheet
│   │   └── image-compress.ts       # ย่อขนาดรูปจากกล้องมือถือก่อนอัปโหลด
│   └── types/
│       └── safety.ts               # โครงสร้างข้อมูล, 28 แผนก, 12 เดือน และสูตรคะแนน
├── .github/workflows/ci.yml        # GitHub Actions ตรวจสอบ Typecheck & Build
├── .env.example                    # ตัวอย่างค่า Environment Variables
├── vercel.json                     # ตั้งค่า Region สิงคโปร์ (sin1) สำหรับผู้ใช้ในไทย
└── package.json
```

---

## ขั้นตอนที่ 1: นำโค้ดขึ้น GitHub

1. สร้าง Repository ใหม่บน [GitHub](https://github.com/new) เช่น `safety-image-tracker`
2. เปิด PowerShell ในโฟลเดอร์โปรเจกต์ แล้วรันคำสั่ง:

```powershell
git init
git add .
git commit -m "feat: initial Safety Image Tracker (Next.js + Vercel + Google Sheets)"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/safety-image-tracker.git
git push -u origin main
```

---

## ขั้นตอนที่ 2: เตรียมฐานข้อมูล Google Sheets (Service Account)

1. สร้างไฟล์ **Google Sheet** ใหม่ (หรือเปิดไฟล์เดิม) แล้วคัดลอก **Spreadsheet ID** จาก URL:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
2. ไปที่ [Google Cloud Console](https://console.cloud.google.com/) → สร้างโปรเจกต์ใหม่ (หรือเลือกโปรเจกต์เดิม)
3. เปิดใช้งาน API ที่เมนู **APIs & Services → Library**:
   - ค้นหาและกด **Enable**: **Google Sheets API**
   - *(ถ้าต้องการเก็บรูปใน Google Drive)* กด **Enable**: **Google Drive API**
4. ไปที่ **IAM & Admin → Service Accounts → Create Service Account** ตั้งชื่อเช่น `safety-tracker-bot`
5. กดเข้า Service Account ที่สร้าง → แท็บ **Keys → Add Key → Create new key → JSON** (จะได้ไฟล์ `.json` ที่มี `client_email` และ `private_key`)
6. กลับไปที่ไฟล์ **Google Sheet** ของคุณ → กดปุ่ม **Share** → เพิ่มอีเมล `client_email` เป็นสิทธิ์ **Editor**

---

## ขั้นตอนที่ 3: Deploy บน Vercel

1. เข้าไปที่ [vercel.com/new](https://vercel.com/new) แล้วเลือก **Import Git Repository** จาก GitHub ที่เพิ่ง Push ขึ้นไป
2. ในส่วน **Environment Variables** ให้เพิ่มค่าต่อไปนี้:

| ชื่อตัวแปร | ค่าที่ใส่ |
|---|---|
| `ADMIN_PASSWORD` | รหัสผ่านสำหรับ Admin ล็อกอินเข้ามาตรวจให้คะแนนและปรับสถานะ (เช่น `Safety@2026`) |
| `GOOGLE_SPREADSHEET_ID` | รหัส Spreadsheet ID จาก URL ของ Google Sheet |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | ค่า `client_email` จากไฟล์ JSON |
| `GOOGLE_PRIVATE_KEY` | ค่า `private_key` จากไฟล์ JSON (ใส่ทั้งก้อนรวม `-----BEGIN PRIVATE KEY-----`) |
| `GOOGLE_RECORDS_SHEET_NAME` | `Safety_Records` *(หรือเปลี่ยนเป็น `Jun` หากต้องการต่อกับแท็บเดิม)* |
| `GOOGLE_CHOICE_SHEET_NAME` | `choice` |

3. **(แนะนำสำหรับเก็บรูปถ่ายความละเอียดสูง)** หลัง Deploy เสร็จ ให้ไปที่โปรเจกต์บน Vercel → แท็บ **Storage → Create Database → Blob** → เชื่อมต่อเข้ากับโปรเจกต์ (Vercel จะเพิ่ม `BLOB_READ_WRITE_TOKEN` ให้อัตโนมัติ) แล้วกด **Redeploy**
   - *ทางเลือก:* หากต้องการเก็บรูปใน Google Drive แทน ให้สร้างโฟลเดอร์ใน Drive, Share ให้ `client_email` เป็น Editor และใส่ `GOOGLE_DRIVE_FOLDER_ID` ใน Vercel
4. เปิดเว็บแอปที่ได้จาก Vercel → ไปที่แท็บ **ตั้งค่าระบบ** → กดปุ่ม **"สร้าง/ตรวจสอบหัวตารางใน Google Sheet อัตโนมัติ"** ระบบจะสร้างแท็บ `Safety_Records` และ `choice` (พร้อม 28 แผนก, 12 เดือน, 3 สถานะ และสีหัวตาราง) ให้ทันที!

---

## ขั้นตอนที่ 4: ติดตั้งเป็นแอปบนมือถือ (PWA)

- **Android (Chrome):** เปิด URL ของ Vercel → แตะเมนู `⋮` → เลือก **Add to Home screen / ติดตั้งแอป**
- **iPhone / iPad (Safari):** เปิด URL ของ Vercel → แตะปุ่ม **Share** → เลือก **Add to Home Screen**

---

## การรันทดสอบในเครื่อง (Local Development)

```powershell
copy .env.example .env.local
# แก้ไขค่าใน .env.local (หรือข้ามได้เพื่อทดสอบในโหมด Demo)
npm install
npm run dev
```
เปิดเบราว์เซอร์ที่ `http://localhost:3000`
