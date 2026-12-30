"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Card, Empty, Field, Modal, Toggle, statusTone } from "@/components/common";
import { IconChevronLeft, IconEye, IconFileText, IconPlus, IconTrash } from "@/components/icons";
import { fmtBaht, fmtDateTime, fmtShortDateTime } from "@/lib/format";
import {
  ORDER_STATUS,
  STATIC_OPTIONS,
  formatInterestedCategories,
  type OrderRecord,
  type TicketHolder,
} from "@/lib/schema";
import { useApp } from "@/lib/store";

/* =========================================================
   6.5 ก. ประวัติคำสั่งซื้อ (SCREEN 1–6 แบบหน้าเต็ม ไม่ใช้ Modal รายละเอียด)
   ========================================================= */

/**
 * คืนชื่อแพ็กเกจและราคาต่อใบของผู้ถือบัตรตามลำดับใน order.items
 * รองรับคำสั่งซื้อที่ซื้อหลายแพ็กเกจปนกัน โดยผู้ถือบัตรเรียงตามจำนวนที่ซื้อของแต่ละรายการสินค้า
 */
function holderPackageAt(order: OrderRecord, holderIndex: number): { name: string; price: number } {
  let cursor = 0;
  for (const item of order.items) {
    if (holderIndex < cursor + item.quantity) {
      return { name: item.packageName, price: item.unitPrice };
    }
    cursor += item.quantity;
  }
  // เผื่อข้อมูลผู้ถือบัตรเกินจำนวนใน items ให้ fallback รายการแรกแทนการ throw error
  return { name: order.items[0]?.packageName ?? "-", price: order.items[0]?.unitPrice ?? 0 };
}

export function AdminOrderHistory({ onInspectProof }: { onInspectProof: (orderId: string) => void }) {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  // เก็บ id ของคำสั่งซื้อที่เปิดดูรายละเอียดแบบหน้าเต็ม (SCREEN 3–6) แทนการเปิด Modal เดิม
  const [detailId, setDetailId] = useState<string | null>(null);

  // ดึงข้อมูลคำสั่งซื้อล่าสุดจาก state ตาม id เพื่อให้สถานะ/เหตุผลอัปเดตตามจริง และ fallback เป็น null หากไม่พบรายการ
  const detail = detailId ? state.orders.find((o) => o.id === detailId) ?? null : null;

  // เลื่อนมุมมองกลับขึ้นบนสุดเมื่อเปลี่ยนระหว่างหน้ารายการ (SCREEN 1) กับหน้ารายละเอียดเต็มจอ (SCREEN 3–6)
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [detailId]);

  const filtered = useMemo(
    () =>
      state.orders
        .filter((o) => {
          const q = query.trim().toLowerCase();
          const name = `${o.buyer.firstName} ${o.buyer.lastName}`.toLowerCase();
          const matchQ = !q || o.orderNumber.toLowerCase().includes(q) || name.includes(q);
          return matchQ && (!status || o.status === status);
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs),
    [state.orders, query, status],
  );

  // หน้ารายละเอียดคำสั่งซื้อแบบหน้าเต็ม (SCREEN 3–6): ไม่ใช้ Modal และไม่แสดงตารางรายการซ้อนด้านหลัง
  if (detail) {
    const isRejected = detail.status === ORDER_STATUS.PAYMENT_REJECTED;
    const isApproved = detail.status === ORDER_STATUS.PAYMENT_APPROVED;
    // กล่องหลักฐานแสดงเฉพาะ SCREEN 4 (ชำระเงินสำเร็จ) และ SCREEN 5 (ชำระเงินไม่ผ่าน) ตาม spec
    const showProofBox = isApproved || isRejected;
    // ใช้หลักฐานล่าสุดของคำสั่งซื้อนี้จาก state.proofs (เวลาอัปโหลดมากที่สุด)
    const latestProof = state.proofs
      .filter((p) => p.orderId === detail.id)
      .sort((a, b) => b.uploadedAtMs - a.uploadedAtMs)[0];

    return (
      <div className="order-detail-scope">
        {/* 1. แถวหัวเรื่อง: ไอคอน < ไร้กรอบ/ไร้ข้อความอยู่นอกแนวกล่องทางซ้าย + หัวเรื่อง + ป้ายสถานะ */}
        <div className="order-detail-heading">
          <button
            type="button"
            className="order-detail-back"
            aria-label="กลับไปหน้าประวัติคำสั่งซื้อ"
            onClick={() => setDetailId(null)}
          >
            <IconChevronLeft size={24} />
          </button>
          <h1>คำสั่งซื้อ #{detail.orderNumber}</h1>
          <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
        </div>

        {/* 2. กล่องรายละเอียดผู้สั่งซื้อ 1 แถว 4 คอลัมน์ ลำดับตาม spec */}
        <Card title="รายละเอียดผู้สั่งซื้อ">
          <div className="order-detail-buyer-grid">
            <div>
              <span>วันที่และเวลาสั่งซื้อ</span>
              <b>{fmtShortDateTime(detail.createdAtMs)}</b>
            </div>
            <div>
              <span>อีเมลรับแจ้งผล</span>
              <b>{detail.buyer.email}</b>
            </div>
            <div>
              <span>ผู้สั่งซื้อ</span>
              <b>{detail.buyer.firstName} {detail.buyer.lastName}</b>
            </div>
            <div>
              <span>เบอร์โทรศัพท์</span>
              <b>{detail.buyer.phone}</b>
            </div>
          </div>
        </Card>

        {/* 3. กล่องจำนวนตั๋วเข้างาน: แสดงครบทุกแถว ไม่จำกัดความสูงและไม่เลื่อนย่อ */}
        <Card title={`จำนวนตั๋วเข้างาน (${detail.ticketHolders.length} รายการ)`}>
          <div className="order-detail-table">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>ผู้ถือบัตร</th>
                  <th>อีเมลผู้ถือบัตร</th>
                  <th>แพ็กเกจ</th>
                  <th style={{ textAlign: "right" }}>ราคา (บาท)</th>
                </tr>
              </thead>
              <tbody>
                {detail.ticketHolders.map((h, idx) => {
                  const pkg = holderPackageAt(detail, idx);
                  return (
                    <tr key={`${h.email}-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>{h.firstName} {h.lastName}</td>
                      <td>{h.email}</td>
                      <td>{pkg.name}</td>
                      <td style={{ textAlign: "right" }}>{pkg.price.toLocaleString("th-TH")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* 4. กล่องหลักฐานการชำระเงิน เฉพาะ SCREEN 4 และ 5 อยู่ในกรอบเส้นประ */}
        {showProofBox && (
          <Card title="หลักฐานการชำระเงิน">
            <div className="order-proof-dropzone">
              {isRejected && (
                <div className="order-proof-reason">
                  <b>เหตุผลการปฏิเสธ</b>
                  <div>{detail.rejectionReason || "ยอดเงินในสลิปไม่ตรงกับยอดคำสั่งซื้อ"}</div>
                </div>
              )}
              {latestProof ? (
                <>
                  {latestProof.previewUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img className="order-proof-img" src={latestProof.previewUrl} alt={latestProof.fileName} />
                  ) : (
                    /* กรณีไฟล์ PDF หรือไม่มี previewUrl แสดงชื่อไฟล์และขนาดแทนรูปพรีวิว */
                    <div className="order-proof-file">
                      <IconFileText size={44} />
                      <div className="order-proof-file-name">{latestProof.fileName}</div>
                      <div className="small">
                        {latestProof.mimeType} · {(latestProof.sizeBytes / 1024).toFixed(0)} KB
                      </div>
                    </div>
                  )}
                  <div className="order-proof-uploaded">
                    อัปโหลดเมื่อ : {fmtShortDateTime(latestProof.uploadedAtMs)}
                  </div>
                </>
              ) : (
                <Empty>ไม่พบไฟล์หลักฐาน</Empty>
              )}
            </div>
          </Card>
        )}
      </div>
    );
  }

  // SCREEN 1: หน้ารายการคำสั่งซื้อพร้อมตัวกรองและตารางสถานะ
  return (
    <div className="order-history-scope">
      <div className="page-head">
        <div>
          <h1>ประวัติคำสั่งซื้อ</h1>
          <p>รายการคำสั่งซื้อทั้งหมดของลูกค้า ดูรายละเอียดและตรวจสอบสลิปได้ที่นี่</p>
        </div>
      </div>

      {/* แถวตัวกรองชิดซ้าย: ช่องค้นหา 272px และ dropdown สถานะ 128px พร้อมปุ่มล้างตัวกรองตาม DS */}
      <div className="order-history-filter">
        <label htmlFor="order-history-search" className="sr-only">ค้นหาเลขที่คำสั่งซื้อ/ ชื่อผู้สั่งซื้อ</label>
        <input
          id="order-history-search"
          type="text"
          placeholder="ค้นหาเลขที่คำสั่งซื้อ/ ชื่อผู้สั่งซื้อ"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label htmlFor="order-history-status" className="sr-only">สถานะคำสั่งซื้อ</label>
        <select
          id="order-history-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">สถานะคำสั่งซื้อ</option>
          {Object.values(ORDER_STATUS).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {(query || status) && (
          <button type="button" className="btn btn-link" onClick={() => { setQuery(""); setStatus(""); }}>
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
      ) : (
        /* ตารางมีเฉพาะเส้นแนวนอน แสดงครบทุกแถว ไม่มีกรอบรอบนอก */
        <div className="order-history-table">
          <table>
            <colgroup>
              <col style={{ width: "16%" }} />
              <col style={{ width: "21%" }} />
              <col style={{ width: "17%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "18%" }} />
              <col style={{ width: "13%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>เลขที่คำสั่งซื้อ</th>
                <th>ผู้สั่งซื้อ</th>
                <th style={{ textAlign: "center" }}>ยอดรวม</th>
                <th style={{ textAlign: "center" }}>วันที่สั่งซื้อ</th>
                <th>สถานะ</th>
                <th style={{ textAlign: "center" }}>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.orderNumber}</b></td>
                  <td>{o.buyer.firstName} {o.buyer.lastName}</td>
                  <td style={{ textAlign: "center" }}>{fmtBaht(o.totalAmount)}</td>
                  <td style={{ textAlign: "center" }}>{fmtShortDateTime(o.createdAtMs)}</td>
                  <td><Badge tone={statusTone(o.status)}>{o.status}</Badge></td>
                  <td style={{ textAlign: "center" }}>
                    {o.status === ORDER_STATUS.PAYMENT_REVIEW ? (
                      /* รายการรอตรวจสอบแสดงเฉพาะปุ่มตรวจสอบหลักฐาน พาไปยัง flow เมนูตรวจสอบหลักฐานพร้อมเลือกใบนี้ */
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => onInspectProof(o.id)}
                      >
                        ตรวจสอบหลักฐาน
                      </button>
                    ) : (
                      /* สถานะอื่นแสดงเฉพาะไอคอนตาเพื่อเปิดหน้ารายละเอียด SCREEN 3–6 แบบหน้าเต็ม */
                      <button
                        type="button"
                        className="icon-btn"
                        title="ดูรายละเอียด"
                        aria-label={`ดูรายละเอียด ${o.orderNumber}`}
                        onClick={() => setDetailId(o.id)}
                      >
                        <IconEye size={18} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   6.5 ข. ประวัติตั๋วเข้างาน
   ========================================================= */
export function AdminTicketHistory() {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [pkgFilter, setPkgFilter] = useState("");
  const [detail, setDetail] = useState<{ holder: TicketHolder; order: OrderRecord } | null>(null);

  const rows = useMemo(() => {
    const list: Array<{ holder: TicketHolder; order: OrderRecord }> = [];
    for (const o of state.orders) {
      if (o.status !== ORDER_STATUS.PAYMENT_APPROVED) continue;
      for (const h of o.ticketHolders) {
        if (h.ticketNumber) list.push({ holder: h, order: o });
      }
    }
    return list
      .filter(({ holder, order }) => {
        const q = query.trim().toLowerCase();
        const name = `${holder.firstName} ${holder.lastName}`.toLowerCase();
        const matchQ =
          !q ||
          holder.ticketNumber?.toLowerCase().includes(q) ||
          order.orderNumber.toLowerCase().includes(q) ||
          name.includes(q);
        const matchPkg = !pkgFilter || order.items.some((i) => i.packageName === pkgFilter);
        return matchQ && matchPkg;
      })
      .sort((a, b) => (b.order.approvedAtMs ?? 0) - (a.order.approvedAtMs ?? 0));
  }, [state.orders, query, pkgFilter]);

  const packageNames = Array.from(new Set(state.packages.map((p) => p.name)));
  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ประวัติตั๋วเข้างาน</h1>
          <p>เรียงวันที่ออกตั๋ว (วันที่แอดมินอนุมัติหลักฐาน) ล่าสุด → เก่าที่สุด</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          placeholder="ค้นหาเลขที่คำสั่งซื้อ / เลขที่ตั๋ว / ชื่อผู้ถือตั๋ว"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={pkgFilter} onChange={(e) => setPkgFilter(e.target.value)}>
          <option value="">ทุกแพ็กเกจ</option>
          {packageNames.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        {(query || pkgFilter) && (
          <button type="button" className="btn btn-link" onClick={() => { setQuery(""); setPkgFilter(""); }}>
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
      ) : (
        <div className="table-surface">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>เลขที่ตั๋ว</th>
                  <th>เลขที่คำสั่งซื้อ</th>
                  <th>ชื่อผู้ถือตั๋ว</th>
                  <th>แพ็กเกจ</th>
                  <th>วันที่ออกตั๋ว</th>
                  <th>สถานะการจับคู่</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ holder, order }) => {
                  const profile = state.businessProfiles.find((p) => p.ticketNumber === holder.ticketNumber);
                  return (
                    <tr key={holder.ticketNumber}>
                      <td><b>{holder.ticketNumber}</b></td>
                      <td>{order.orderNumber}</td>
                      <td>{holder.firstName} {holder.lastName}</td>
                      <td>{order.items.map((i) => i.packageName).join(", ")}</td>
                      <td>{fmtDateTime(order.approvedAtMs)}</td>
                      <td>
                        {profile ? (
                          <Badge tone={statusTone(profile.matchStatus)}>{profile.matchStatus}</Badge>
                        ) : (
                          <Badge tone="neutral">ยังไม่ได้กรอกข้อมูล</Badge>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          title="ดูรายละเอียด"
                          aria-label={`ดูรายละเอียด ${holder.ticketNumber}`}
                          onClick={() => setDetail({ holder, order })}
                        >
                          <IconEye size={18} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detail && (() => {
        const profile = state.businessProfiles.find((p) => p.ticketNumber === detail.holder.ticketNumber);
        return (
          <Modal title={`รายละเอียดตั๋ว ${detail.holder.ticketNumber}`} onClose={() => setDetail(null)}>
            <h3>รายละเอียดตั๋ว</h3>
            <div className="summary-inset" style={{ maxWidth: "none", margin: "0 0 1rem" }}>
              <div className="summary-inset-row"><span>เลขที่ตั๋ว</span><b>{detail.holder.ticketNumber}</b></div>
              <div className="summary-inset-row"><span>เลขที่คำสั่งซื้อ</span><b>{detail.order.orderNumber}</b></div>
              <div className="summary-inset-row"><span>ชื่อ-นามสกุล</span><b>{detail.holder.firstName} {detail.holder.lastName}</b></div>
              <div className="summary-inset-row"><span>Email</span><b>{detail.holder.email}</b></div>
              <div className="summary-inset-row"><span>เบอร์โทร</span><b>{detail.holder.phone}</b></div>
              <div className="summary-inset-row"><span>ปีที่จบการศึกษา</span><b>พ.ศ. {detail.holder.graduationYear}</b></div>
              <div className="summary-inset-row"><span>แพ็กเกจ</span><b>{detail.order.items.map((i) => i.packageName).join(", ")}</b></div>
              <div className="summary-inset-row"><span>วันที่ออกตั๋ว</span><b>{fmtDateTime(detail.order.approvedAtMs)}</b></div>
            </div>
            <h3>ข้อมูลคำสั่งซื้อ</h3>
            <p className="muted">
              ผู้สั่งซื้อ: {detail.order.buyer.firstName} {detail.order.buyer.lastName} ({detail.order.buyer.email} /{" "}
              {detail.order.buyer.phone}) · ยอดชำระ: <b>{fmtBaht(detail.order.totalAmount)}</b> · วันที่สั่งซื้อ:{" "}
              {fmtDateTime(detail.order.createdAtMs)}
            </p>
            <h3>ข้อมูลธุรกิจ</h3>
            {profile ? (
              <div className="summary-inset" style={{ maxWidth: "none", margin: 0 }}>
                <div className="summary-inset-row"><span>ชื่อธุรกิจ / แบรนด์</span><b>{dash(profile.businessName)}</b></div>
                <div className="summary-inset-row"><span>ตำแหน่งและบทบาท</span><b>{dash(profile.positionGroup)}</b></div>
                <div className="summary-inset-row"><span>ประเภทธุรกิจ</span><b>{dash(profile.businessCategory)}</b></div>
                <div className="summary-inset-row"><span>ขนาดบริษัท</span><b>{dash(profile.companySize)}</b></div>
                <div className="summary-inset-row"><span>ธุรกิจที่สนใจ</span><b>{formatInterestedCategories(profile.interestedCategories, profile.interestedOther).join(", ") || "ไม่ได้ระบุ"}</b></div>
                <div className="summary-inset-row"><span>ความต้องการทางธุรกิจ</span><b>{dash(profile.businessNeed)}</b></div>
                <div className="summary-inset-row"><span>วันที่ยืนยันจับคู่</span><b>{fmtDateTime(profile.matchedAtMs)}</b></div>
                <div className="summary-inset-row"><span>คู่ที่จับคู่</span><b>{(profile.matchedWithTicketNumbers ?? []).join(", ") || "-"}</b></div>
              </div>
            ) : (
              <p className="muted">ผู้ถือตั๋วนี้ยังไม่ได้กรอกข้อมูลธุรกิจ</p>
            )}
          </Modal>
        );
      })()}
    </>
  );
}

/* =========================================================
   6.6 Master data — หัวข้อเดียว "ประเภทธุรกิจ" (Q26)
   ========================================================= */
export function AdminMasterData() {
  const { state, actions } = useApp();
  const [newOption, setNewOption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const md = state.masterCategories;

  function add() {
    const err = actions.addMasterCategory(newOption);
    if (err) {
      setError(err);
      return;
    }
    setNewOption("");
    setError(null);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Master data</h1>
          <p>จัดการตัวเลือกหัวข้อ «ประเภทธุรกิจ» (ตำแหน่ง / ขนาดบริษัท / ความต้องการ / เหตุผลปฏิเสธ / ปีจบ เป็นค่าตายตัวในฟอร์ม)</p>
        </div>
      </div>

      <div className="table-surface" style={{ marginBottom: "1.25rem" }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ชื่อหัวข้อ</th>
                <th>จำนวนตัวเลือกทั้งหมด</th>
                <th>สถานะการใช้งาน</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>{md.topic}</b></td>
                <td>
                  {md.options.length} ตัวเลือก ({md.options.filter((o) => o.isActive).length} เปิดใช้งาน)
                </td>
                <td>
                  <Badge tone={md.isActive ? "ok" : "neutral"}>
                    {md.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                  </Badge>
                </td>
                <td>
                  <Toggle
                    checked={md.isActive}
                    onChange={() => actions.toggleMasterTopicActive()}
                    label={`สลับสถานะหัวข้อ ${md.topic}`}
                    text={md.isActive ? "เปิดหัวข้อ" : "ปิดหัวข้อ"}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <Card
        title={`ตัวเลือกในหัวข้อ «${md.topic}»`}
        subtitle={
          md.isActive
            ? "หัวข้อเปิดอยู่ จึงเพิ่มหรือลบตัวเลือกไม่ได้ (ปิดสวิตช์หัวข้อด้านบนก่อนแก้ไข)"
            : "หัวข้อปิดอยู่ สามารถเพิ่ม ลบ และเปิด-ปิดตัวเลือกได้"
        }
      >
        <div className="option-list">
          {md.options.map((o) => (
            <div className="option-row" key={o.label}>
              <span style={{ fontWeight: 500 }}>{o.label}</span>
              <div className="row-actions">
                <Toggle
                  checked={o.isActive}
                  onChange={() => actions.toggleMasterCategoryActive(o.label)}
                  label={`สลับสถานะตัวเลือก ${o.label}`}
                  text={o.isActive ? "เปิด" : "ปิด"}
                />
                {!md.isActive && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-outline"
                    onClick={() => actions.removeMasterCategory(o.label)}
                  >
                    <IconTrash size={14} />
                    ลบ
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {!md.isActive && (
          <div className="option-add">
            <Field label="เพิ่มตัวเลือกใหม่">
              <input
                value={newOption}
                onChange={(e) => setNewOption(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()}
                placeholder="ชื่อตัวเลือกประเภทธุรกิจ"
              />
            </Field>
            <button type="button" className="btn btn-primary" onClick={add}>
              <IconPlus size={16} />
              เพิ่มตัวเลือก
            </button>
            {error && <p className="alert err" role="alert">{error}</p>}
          </div>
        )}
      </Card>

      <Card title="ค่าตายตัวในฟอร์ม (ไม่ใช่ Master data)">
        <div className="detail-grid">
          <div><span>ตำแหน่งและบทบาท (5 กลุ่ม)</span><b>{STATIC_OPTIONS.positions.join(" · ")}</b></div>
          <div><span>ขนาดบริษัท (6 ช่วง)</span><b>{STATIC_OPTIONS.companySizes.join(" · ")}</b></div>
          <div><span>ความต้องการทางธุรกิจ (5 อย่าง)</span><b>{STATIC_OPTIONS.businessNeeds.join(" · ")}</b></div>
          <div><span>เหตุผลปฏิเสธการชำระเงิน (4 ข้อ)</span><b>{STATIC_OPTIONS.rejectionReasons.join(" · ")}</b></div>
          <div><span>ปีที่จบการศึกษา</span><b>ทุกปี พ.ศ. (Dropdown)</b></div>
        </div>
      </Card>
    </>
  );
}
