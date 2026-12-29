"use client";

import { EVENT_INFO, type PaymentEmailMeta } from "@/lib/schema";

export type EmailNavPage = "lookup-order" | "lookup-ticket" | "matching";

/**
 * ตัวอย่างอีเมลแจ้งผลตรวจสอบการชำระเงิน — ผ่าน / ไม่ผ่าน
 * ดีไซน์ตาม Figma Wireframe 435:5851 (โทนสีตาม design system:
 * ผ่าน = ธีมเขียวสำเร็จ · ไม่ผ่าน = กล่องเหตุผลแดง + ปุ่มน้ำเงิน)
 */
export function PaymentEmailPreview({
  meta,
  passed,
  onNav,
}: {
  meta: PaymentEmailMeta;
  passed: boolean;
  onNav?: (page: EmailNavPage) => void;
}) {
  const go = (page: EmailNavPage) => onNav?.(page);
  const totalColSpan = passed ? 5 : 4; // คอลัมน์ฝั่งซ้ายของแถวสรุป (ไม่นับช่องราคา)

  return (
    <div className={`email-preview ${passed ? "is-pass" : "is-fail"}`}>
      <div className="email-preview-logo">
        <img src="/favicon.svg" alt="Montfort Alumni Business Networking" width={72} height={72} />
      </div>

      <h2 className="email-preview-title">{passed ? "ชำระเงินสำเร็จ" : "ตรวจสอบการชำระเงินไม่ผ่าน"}</h2>
      <p className="email-preview-sub">
        {passed
          ? "ยืนยันการจองตั๋วและรายละเอียดตั๋วเข้างานของคุณ"
          : "การจองตั๋วของคุณยังไม่ได้รับการยืนยัน"}
      </p>

      <div className="email-preview-body">
        <p className="email-greet">เรียน คุณ{meta.buyerName}</p>

        <p className="email-lead">
          เพื่อแจ้งผลตรวจสอบหลักฐานการชำระเงินของคำสั่งซื้อ <b>#{meta.orderNumber}</b> ณ {meta.reviewedAtText}{" "}
          ระบบตรวจสอบพบว่า{" "}
          {passed ? (
            <>
              การชำระเงินของคุณผ่านแล้ว <b>งาน {EVENT_INFO.name}</b> ขอแสดงความยินดี คุณสามารถใช้เลขที่ตั๋วเพื่อเข้างาน
              และใช้บริการ Business Matching ได้ตามขั้นตอน
            </>
          ) : (
            <>
              การชำระเงินของคุณยังไม่ผ่าน <b>งาน {EVENT_INFO.name}</b> จึงขอให้ตรวจสอบและอัปโหลดหลักฐานใหม่อีกครั้ง
              {meta.resubmitDeadlineText && (
                <>
                  {" "}
                  ก่อน <b>{meta.resubmitDeadlineText}</b> มิฉะนั้นคำสั่งซื้อจะถูกยกเลิกอัตโนมัติ
                </>
              )}
            </>
          )}
        </p>

        {!passed && meta.reason && (
          <div className="email-reason">
            <h4>เหตุผลที่ไม่ผ่านการตรวจสอบ</h4>
            <p>{meta.reason}</p>
          </div>
        )}

        <p className="email-section-label">รายละเอียดคำสั่งซื้อ</p>
        <div className="email-order-card">
          <div className="email-order-no">
            <span>เลขที่คำสั่งซื้อ</span>
            <b>#{meta.orderNumber}</b>
          </div>
          <div className="email-order-grid">
            <div>
              <span>วันที่และเวลาสั่งซื้อ</span>
              <b>{meta.orderDateTime}</b>
            </div>
            <div>
              <span>ผู้สั่งซื้อ</span>
              <b>{meta.buyerName}</b>
            </div>
            <div>
              <span>อีเมลรับแจ้งผล</span>
              <b>{meta.buyerEmail}</b>
            </div>
            <div>
              <span>เบอร์โทรศัพท์</span>
              <b>{meta.buyerPhone}</b>
            </div>
            <div>
              <span>จำนวนตั๋วเข้างาน</span>
              <b>{meta.participantCount} รายการ</b>
            </div>
          </div>
        </div>

        <p className="email-section-label">รายการตั๋ว</p>
        <div className="email-table-wrap">
          <table className="email-table">
            <thead>
              <tr>
                <th>#</th>
                {passed && <th>เลขที่ตั๋ว</th>}
                <th>ชื่อผู้ถือตั๋ว</th>
                <th>อีเมลผู้ถือตั๋ว</th>
                <th>แพ็กเกจ</th>
                <th>ราคา (บาท)</th>
              </tr>
            </thead>
            <tbody>
              {meta.holders.map((h, i) => (
                <tr key={`${h.email}-${i}`}>
                  <td>{i + 1}</td>
                  {passed && <td className="email-mono">{h.ticketNumber || "—"}</td>}
                  <td>{h.name}</td>
                  <td>{h.email}</td>
                  <td>{h.packageName}</td>
                  <td>{h.price.toLocaleString("th-TH")}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={totalColSpan} className="email-table-note">
                  ราคาทั้งหมดรวมภาษีมูลค่าเพิ่มแล้ว
                </td>
                <td className="email-table-total">
                  ชำระเงินทั้งหมด <b>{meta.totalAmount.toLocaleString("th-TH")} บาท</b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="email-actions">
          {passed ? (
            <>
              <button type="button" className="btn-email btn-email-ok" onClick={() => go("lookup-ticket")}>
                ตรวจสอบข้อมูลตั๋วเข้างาน
              </button>
              <button type="button" className="btn-email btn-email-ok-ghost" onClick={() => go("matching")}>
                จับคู่ทางธุรกิจ
              </button>
            </>
          ) : (
            <button type="button" className="btn-email btn-email-primary" onClick={() => go("lookup-order")}>
              อัปโหลดหลักฐานอีกครั้ง
            </button>
          )}
        </div>

        {!passed && (
          <p className="email-auto-notice">อีเมลนี้เป็นการแจ้งเตือนอัตโนมัติจากระบบ กรุณาอย่าตอบกลับอีเมลนี้</p>
        )}
      </div>
    </div>
  );
}
