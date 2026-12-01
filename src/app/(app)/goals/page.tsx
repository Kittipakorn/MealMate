import type { Metadata } from "next";

import { TargetIcon } from "@/components/layout/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "เป้าหมาย",
};

export default function GoalsPage() {
  return (
    <>
      <PageHeader
        eyebrow="เป้าหมาย"
        title="เป้าหมายโภชนาการ"
        description="ตั้งเป้าหมายแคลอรี่และสารอาหารรายวัน เพื่อให้เห็นความคืบหน้าชัดเจนขึ้น"
      />

      <Card className="mt-8">
        <EmptyState
          icon={<TargetIcon className="h-6 w-6" />}
          title="ยังไม่ได้ตั้งเป้าหมาย"
          description="ระบบจะให้คุณกำหนดแคลอรี่ โปรตีน คาร์โบไฮเดรต ไขมัน และน้ำหนักเป้าหมายได้จากหน้านี้"
          phase="เปิดใช้งานใน Phase 5"
        />
      </Card>
    </>
  );
}
