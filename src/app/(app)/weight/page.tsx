import type { Metadata } from "next";

import { ScaleIcon } from "@/components/layout/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "น้ำหนัก",
};

export default function WeightPage() {
  return (
    <>
      <PageHeader
        eyebrow="น้ำหนัก"
        title="น้ำหนักและแนวโน้ม"
        description="บันทึกน้ำหนักเป็นระยะ แล้วดูเส้นทางที่ค่อย ๆ ขยับไปหาเป้าหมาย"
      />

      <Card className="mt-8">
        <EmptyState
          icon={<ScaleIcon className="h-6 w-6" />}
          title="ยังไม่มีบันทึกน้ำหนัก"
          description="เมื่อเริ่มบันทึกน้ำหนักผ่าน LINE กราฟแนวโน้มและความคืบหน้าจะแสดงที่นี่"
          phase="เปิดใช้งานใน Phase 5"
        />
      </Card>
    </>
  );
}
