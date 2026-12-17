import {
  SafetyRecord,
  CreateSafetyRecordInput,
  UpdateSafetyRecordInput,
  calculateSafetyScore,
  normalizeStatus,
} from "@/types/safety";

const INITIAL_DEMO_RECORDS: SafetyRecord[] = [
  {
    id: "demo-pending-1",
    rowNumber: 1,
    month: "มิถุนายน",
    department: "Boiler 2",
    owner: "สมชาย ใจดี",
    photoUrl: "",
    description:
      "พบท่อไอน้ำบริเวณทางเดินชั้น 2 ฉนวนหุ้มชำรุด มีความร้อนแผ่ออกมา อาจทำให้พนักงานเดินผ่านได้รับบาดเจ็บจากการถูกความร้อน",
    behaviorFlag: false,
    unsafeConditionFlag: false,
    ideaFlag: false,
    bonusFlag: false,
    totalScore: 0,
    correctiveAction: "เสนอให้แจ้งแผนกซ่อมบำรุงเข้าหุ้มฉนวนใหม่และติดป้ายเตือนความร้อนชั่วคราว",
    status: "Unfinish",
    afterPhotoUrl: "",
    createdAt: "2026-06-24T09:15:00+07:00",
    updatedAt: "2026-06-24T09:15:00+07:00",
  },
  {
    id: "demo-1",
    rowNumber: 2,
    month: "มิถุนายน",
    department: "Grower Service",
    owner: "วิไลลักษณ์",
    photoUrl: "",
    description:
      "ถอดล้อกระเช้า สวมใส่อุปกรณ์และใช้เครื่องมือถูกวิธีและถูกต้องตามมาตรฐานความปลอดภัย",
    behaviorFlag: true,
    unsafeConditionFlag: false,
    ideaFlag: false,
    bonusFlag: false,
    totalScore: 1,
    correctiveAction: "",
    status: "Finish",
    afterPhotoUrl: "",
    createdAt: "2026-06-02T08:30:00+07:00",
    updatedAt: "2026-06-02T08:30:00+07:00",
  },
  {
    id: "demo-2",
    rowNumber: 3,
    month: "มิถุนายน",
    department: "Grower Service",
    owner: "สามารถ",
    photoUrl: "Near miss",
    description:
      "เหตุการณ์ Near miss ระหว่างยกเสาไม้ขนาดใหญ่ด้วยรถเครน ลอกตัวเล็กน้ำหนักประมาณ 20 กก. ที่ไม่ได้ใช้งานเกิดไหลหล่นลงมาห่างจากผู้ปฏิบัติงานไม่เกิน 3 เมตร",
    behaviorFlag: false,
    unsafeConditionFlag: true,
    ideaFlag: false,
    bonusFlag: true,
    totalScore: 3,
    correctiveAction:
      "ตรวจเช็คเครื่องมือเครื่องจักรก่อนปฏิบัติงานทุกครั้ง ไม่อยู่ใกล้หรือใต้ชิ้นงานที่มีความเสี่ยง และทบทวนแผนการทำงานก่อนเริ่มงาน",
    status: "Finish",
    afterPhotoUrl: "",
    createdAt: "2026-06-04T10:15:00+07:00",
    updatedAt: "2026-06-05T14:20:00+07:00",
  },
  {
    id: "demo-3",
    rowNumber: 4,
    month: "มิถุนายน",
    department: "Evaporator 3",
    owner: "ทศพล กีฬารัตน์",
    photoUrl: "",
    description:
      "สวมใส่อุปกรณ์ PPE ถูกต้องและเหมาะสมในการปฏิบัติงานบนที่สูง มีการดึงเชือก life line ตลอดการทำงาน",
    behaviorFlag: true,
    unsafeConditionFlag: false,
    ideaFlag: false,
    bonusFlag: false,
    totalScore: 1,
    correctiveAction: "",
    status: "Finish",
    afterPhotoUrl: "",
    createdAt: "2026-06-06T09:00:00+07:00",
    updatedAt: "2026-06-06T09:00:00+07:00",
  },
  {
    id: "demo-4",
    rowNumber: 9,
    month: "มิถุนายน",
    department: "Evaporator 3",
    owner: "คณาศักดิ์ สายบุญลี",
    photoUrl: "",
    description:
      "ชั้นล่างแผนกหม้อต้ม 3 วางสิ่งกีดขวางบริเวณถังดับเพลิง อาจทำให้เข้าถึงอุปกรณ์ไม่ทันเมื่อเกิดเหตุฉุกเฉิน",
    behaviorFlag: false,
    unsafeConditionFlag: true,
    ideaFlag: false,
    bonusFlag: true,
    totalScore: 3,
    correctiveAction:
      "แก้ไขโดยการย้ายและเก็บสิ่งของออกจากบริเวณถังดับเพลิงให้เรียบร้อย",
    status: "Unfinish",
    afterPhotoUrl: "",
    createdAt: "2026-06-10T11:20:00+07:00",
    updatedAt: "2026-06-10T11:20:00+07:00",
  },
  {
    id: "demo-5",
    rowNumber: 13,
    month: "มิถุนายน",
    department: "Evaporator 3",
    owner: "คณาศักดิ์ สายบุญลี",
    photoUrl: "",
    description:
      "พื้นถนนบริเวณหน้าอาคารโรงรีไฟน์เก่ามีเหล็กเส้นโผล่ขึ้น อาจเกิดอันตรายกับผู้สัญจรไปมา",
    behaviorFlag: false,
    unsafeConditionFlag: true,
    ideaFlag: false,
    bonusFlag: true,
    totalScore: 3,
    correctiveAction:
      "แนะนำให้แผนกโยธาตัดเหล็กออกแล้วเอายางมะตอยมาปิดถนนให้เรียบร้อย",
    status: "In progress",
    afterPhotoUrl: "",
    createdAt: "2026-06-12T13:45:00+07:00",
    updatedAt: "2026-06-14T16:10:00+07:00",
  },
  {
    id: "demo-6",
    rowNumber: 22,
    month: "มิถุนายน",
    department: "Grower Service",
    owner: "สายันต์",
    photoUrl: "",
    description:
      "การเก็บถังลมและถังออกซิเจน ควรมีคอกกั้นทั้ง 3 ด้าน ส่วนด้านหน้าควรมีโซ่ 2 เส้นรัดบน-ล่างเพื่อกันล้ม",
    behaviorFlag: false,
    unsafeConditionFlag: false,
    ideaFlag: true,
    bonusFlag: false,
    totalScore: 3,
    correctiveAction:
      "เสนอจัดทำคอกเหล็กกั้น 3 ด้าน พร้อมโซ่คล้อง 2 ระดับหน้าคอกเก็บถังแก๊ส",
    status: "Unfinish",
    afterPhotoUrl: "",
    createdAt: "2026-06-15T15:00:00+07:00",
    updatedAt: "2026-06-15T15:00:00+07:00",
  },
  {
    id: "demo-7",
    rowNumber: 25,
    month: "มิถุนายน",
    department: "Refine Packing",
    owner: "ชูโชค คำสวนจิก",
    photoUrl: "",
    description:
      "ห้องน้ำผู้ชายตรงโรงอาหารมีฝาครอบประตูหลุดลงมา อาจทำให้ชนศีรษะพนักงานขณะเข้าใช้งาน",
    behaviorFlag: false,
    unsafeConditionFlag: true,
    ideaFlag: false,
    bonusFlag: true,
    totalScore: 3,
    correctiveAction: "นำกาวมาติดหรือเชื่อมยึดติดกับโครงสร้างให้มั่นคง",
    status: "Unfinish",
    afterPhotoUrl: "",
    createdAt: "2026-06-18T08:40:00+07:00",
    updatedAt: "2026-06-18T08:40:00+07:00",
  },
  {
    id: "demo-8",
    rowNumber: 26,
    month: "มิถุนายน",
    department: "Grower Service",
    owner: "ธงชัย สายศรี",
    photoUrl: "",
    description:
      "การผูกมัดและอุปกรณ์ที่ใช้ผูกมัดรอกไม่ปลอดภัย เสี่ยงหลุดร่วงระหว่างยกชิ้นงาน",
    behaviorFlag: false,
    unsafeConditionFlag: true,
    ideaFlag: false,
    bonusFlag: true,
    totalScore: 3,
    correctiveAction: "เปลี่ยนอุปกรณ์ยึดเกาะให้ได้มาตรฐานและตรวจเช็คความแน่นหนา",
    status: "Finish",
    afterPhotoUrl: "",
    createdAt: "2026-06-20T14:05:00+07:00",
    updatedAt: "2026-06-21T09:30:00+07:00",
  },
  {
    id: "demo-9",
    rowNumber: 7,
    month: "มิถุนายน",
    department: "Warehouse",
    owner: "ประภาพร แก้วสะเทียน",
    photoUrl: "",
    description:
      "ปฏิบัติงานคล้องหูสลิงโดยไม่สวมถุงมือ อาจทำให้นิ้วมือกระแทกหรือบาดเจ็บขณะทำงานร่วมกับรถโฟล์คลิฟท์",
    behaviorFlag: true,
    unsafeConditionFlag: false,
    ideaFlag: false,
    bonusFlag: false,
    totalScore: 1,
    correctiveAction: "กำชับการสวมถุงมือป้องกันทุกครั้งก่อนคล้องสลิง",
    status: "Finish",
    afterPhotoUrl: "",
    createdAt: "2026-06-22T11:10:00+07:00",
    updatedAt: "2026-06-22T11:10:00+07:00",
  },
];

let demoStore: SafetyRecord[] = [...INITIAL_DEMO_RECORDS];

export function listDemoRecords(): SafetyRecord[] {
  return [...demoStore];
}

export function createDemoRecord(input: CreateSafetyRecordInput): SafetyRecord {
  const now = new Date().toISOString();
  const record: SafetyRecord = {
    id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rowNumber: demoStore.length + 2,
    month: input.month.trim(),
    department: input.department.trim(),
    owner: input.owner.trim(),
    photoUrl: input.photoUrl.trim(),
    description: input.description.trim(),
    behaviorFlag: Boolean(input.behaviorFlag),
    unsafeConditionFlag: Boolean(input.unsafeConditionFlag),
    ideaFlag: Boolean(input.ideaFlag),
    bonusFlag: Boolean(input.bonusFlag),
    totalScore: calculateSafetyScore(input),
    correctiveAction: (input.correctiveAction ?? "").trim(),
    status: normalizeStatus(input.status ?? "Unfinish"),
    afterPhotoUrl: (input.afterPhotoUrl ?? "").trim(),
    createdAt: now,
    updatedAt: now,
    avatarId: input.avatarId?.trim() || undefined,
    assigneeName: input.assigneeName?.trim() || undefined,
    assigneeEmail: input.assigneeEmail?.trim() || undefined,
  };
  demoStore = [record, ...demoStore];
  return record;
}

export function updateDemoRecord(
  id: string,
  input: UpdateSafetyRecordInput
): SafetyRecord | null {
  const idx = demoStore.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const current = demoStore[idx];
  const updated: SafetyRecord = {
    ...current,
    month: input.month !== undefined ? input.month.trim() : current.month,
    department:
      input.department !== undefined ? input.department.trim() : current.department,
    owner: input.owner !== undefined ? input.owner.trim() : current.owner,
    photoUrl: input.photoUrl !== undefined ? input.photoUrl.trim() : current.photoUrl,
    description:
      input.description !== undefined
        ? input.description.trim()
        : current.description,
    behaviorFlag:
      input.behaviorFlag !== undefined ? input.behaviorFlag : current.behaviorFlag,
    unsafeConditionFlag:
      input.unsafeConditionFlag !== undefined
        ? input.unsafeConditionFlag
        : current.unsafeConditionFlag,
    ideaFlag: input.ideaFlag !== undefined ? input.ideaFlag : current.ideaFlag,
    bonusFlag: input.bonusFlag !== undefined ? input.bonusFlag : current.bonusFlag,
    correctiveAction:
      input.correctiveAction !== undefined
        ? input.correctiveAction.trim()
        : current.correctiveAction,
    status:
      input.status !== undefined ? normalizeStatus(input.status) : current.status,
    afterPhotoUrl:
      input.afterPhotoUrl !== undefined
        ? input.afterPhotoUrl.trim()
        : current.afterPhotoUrl,
    assigneeName:
      input.assigneeName !== undefined
        ? input.assigneeName.trim() || undefined
        : current.assigneeName,
    assigneeEmail:
      input.assigneeEmail !== undefined
        ? input.assigneeEmail.trim() || undefined
        : current.assigneeEmail,
    updatedAt: new Date().toISOString(),
  };

  updated.totalScore = calculateSafetyScore(updated);
  demoStore[idx] = updated;
  return updated;
}

export function deleteDemoRecord(id: string): boolean {
  const before = demoStore.length;
  demoStore = demoStore.filter((item) => item.id !== id);
  return demoStore.length < before;
}
