import type { Metadata } from "next";

import { BowlIcon } from "@/components/layout/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "บันทึกอาหาร",
};

export default function FoodLogPage() {
  return (
    <>
      <PageHeader
        eyebrow="บันทึกอาหาร"
        title="ประวัติการกิน"
        description="รายการอาหารที่บันทึกไว้จะแสดงที่นี่ พร้อมแคลอรี่และสารอาหาร"
      />

      <Card className="mt-8">
        <EmptyState
          icon={<BowlIcon className="h-6 w-6" />}
          title="ยังไม่มีบันทึกอาหาร"
          description="ส่งชื่ออาหารหรือรูปใน LINE เพื่อเริ่มบันทึก การบันทึกโภชนาการอัตโนมัติจะเปิดใช้งานในขั้นถัดไป"
          phase="เปิดใช้งานใน Phase 4"
        />
      </Card>
    </>
  );
}
