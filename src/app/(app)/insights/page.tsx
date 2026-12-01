import type { Metadata } from "next";

import { ChartIcon } from "@/components/layout/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "ข้อมูลเชิงลึก",
};

export default function InsightsPage() {
  return (
    <>
      <PageHeader
        eyebrow="ข้อมูลเชิงลึก"
        title="รูปแบบการกินของคุณ"
        description="สรุปรายวัน รายสัปดาห์ และแนวโน้มที่ควรรู้ จะรวมอยู่ที่หน้านี้"
      />

      <Card className="mt-8">
        <EmptyState
          icon={<ChartIcon className="h-6 w-6" />}
          title="ยังไม่มีข้อมูลให้วิเคราะห์"
          description="เมื่อมีบันทึกอาหารและน้ำหนักต่อเนื่องกัน ระบบจะสรุปค่าเฉลี่ยและรูปแบบการกินให้ดูย้อนหลัง"
          phase="เปิดใช้งานใน Phase 6"
        />
      </Card>
    </>
  );
}
