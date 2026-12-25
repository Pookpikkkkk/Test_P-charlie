"use client";

import { useEffect, useState } from "react";
import { Badge, Card, Field, Stepper, statusTone } from "@/components/common";
import { MATCH_STATUS, STATIC_OPTIONS, type BusinessProfileDoc, type BusinessProfileRecord, type TicketHolder } from "@/lib/schema";
import { useApp } from "@/lib/store";

const MATCH_STEPS = ["ตรวจสอบข้อมูล", "กรอกข้อมูลธุรกิจ", "ส่งข้อมูล"];

export function ClientMatching({
  prefill,
}: {
  prefill?: { ticketNumber: string; phone: string } | null;
}) {
  const { state, actions } = useApp();
  const [step, setStep] = useState(0);
  const [ticketNumber, setTicketNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [searched, setSearched] = useState(false);
  const [holder, setHolder] = useState<(TicketHolder & { packageName: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    businessName: "",
    positionGroup: "",
    businessCategory: "",
    companySize: "",
    interestedCategories: [] as string[],
    businessNeed: "",
  });
  const [submittedProfile, setSubmittedProfile] = useState<BusinessProfileRecord | null>(null);

  const categories = state.masterCategories.isActive
    ? state.masterCategories.options.filter((o) => o.isActive).map((o) => o.label)
    : [];

  function verifyTicket(num = ticketNumber, tel = phone) {
    const found = state.orders.flatMap((o) =>
      o.ticketHolders
        .filter((h) => h.ticketNumber && h.ticketNumber === num.trim() && h.phone === tel.trim())
        .map((h) => ({ ...h, packageName: o.items.map((i) => i.packageName).join(", ") })),
    )[0];
    setHolder(found ?? null);
    setSearched(true);
    setError(null);
  }

  useEffect(() => {
    if (!prefill) return;
    setTicketNumber(prefill.ticketNumber);
    setPhone(prefill.phone);
    verifyTicket(prefill.ticketNumber, prefill.phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  function toggleInterest(label: string) {
    setForm((f) => {
      const exists = f.interestedCategories.includes(label);
      if (!exists && f.interestedCategories.length >= 3) return f; // สูงสุด 3 หมวด (E18.2)
      return {
        ...f,
        interestedCategories: exists
          ? f.interestedCategories.filter((c) => c !== label)
          : [...f.interestedCategories, label],
      };
    });
  }

  function submitForm() {
    if (!form.businessCategory || !form.businessNeed) {
      setError("กรุณาเลือกประเภทธุรกิจและความต้องการทางธุรกิจ (*)");
      return;
    }
    const created = actions.submitBusinessProfile({
      ticketNumber: holder!.ticketNumber!,
      businessName: form.businessName,
      positionGroup: form.positionGroup as BusinessProfileDoc["positionGroup"],
      businessCategory: form.businessCategory,
      companySize: form.companySize as BusinessProfileDoc["companySize"],
      interestedCategories: form.interestedCategories,
      businessNeed: form.businessNeed as BusinessProfileDoc["businessNeed"],
    });
    setSubmittedProfile(created);
    setError(null);
    setStep(2);
  }

  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      <Card>
        <Stepper steps={MATCH_STEPS} current={step} />
      </Card>

      {step === 0 && (
        <Card title="ตรวจสอบข้อมูลตั๋ว ก่อนกรอกข้อมูลจับคู่ทางธุรกิจ">
          <div className="form-grid">
            <Field label="เลขที่ตั๋ว" required>
              <input value={ticketNumber} onChange={(e) => { setTicketNumber(e.target.value); setSearched(false); }} placeholder="PC-261206-0004-001" />
            </Field>
            <Field label="เบอร์โทรของผู้ถือตั๋ว" required>
              <input value={phone} onChange={(e) => { setPhone(e.target.value); setSearched(false); }} placeholder="0866666666" />
            </Field>
          </div>
          <button className="btn btn-primary" onClick={() => verifyTicket()}>ตรวจสอบข้อมูลตั๋ว</button>
          <p className="muted">ตัวอย่างเลขตั๋วที่ออกแล้ว: <code>PC-261206-0004-001</code> / เบอร์ <code>0866666666</code></p>
          {searched && !holder && (
            <div className="notice err">
              <b>ไม่พบข้อมูลตั๋ว</b> — สามารถตรวจสอบสถานะคำสั่งซื้อ หรือจองตั๋วเข้างานได้
            </div>
          )}
          {holder && (
            <div className="notice ok">
              <Badge tone="ok">พบข้อมูลตั๋ว</Badge>
              <p>เลขที่ตั๋ว: <b>{holder.ticketNumber}</b> • ประเภทตั๋วเข้างาน: <b>{holder.packageName}</b></p>
              <button className="btn btn-primary" onClick={() => setStep(1)}>กรอกข้อมูลธุรกิจ →</button>
            </div>
          )}
        </Card>
      )}

      {step === 1 && holder && (
        <Card title="กรอกข้อมูลธุรกิจและความต้องการทางธุรกิจ" subtitle="ข้อมูลชื่อ–นามสกุล / Email / เบอร์โทร ดึงจากตั๋วอัตโนมัติ แก้ไขไม่ได้ (E18.1)">
          <div className="locked-box">
            <b>ข้อมูลผู้ถือตั๋ว (ล็อก)</b>
            <div>{holder.firstName} {holder.lastName} • {holder.email} • {holder.phone}</div>
          </div>
          <div className="form-grid">
            <Field label="ชื่อธุรกิจ / แบนด์">
              <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} placeholder="ไม่บังคับ" />
            </Field>
            <Field label="ตำแหน่งและบทบาท">
              <select value={form.positionGroup} onChange={(e) => setForm({ ...form, positionGroup: e.target.value })}>
                <option value="">ไม่ได้ระบุ</option>
                {STATIC_OPTIONS.positions.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="ประเภทธุรกิจ" required>
              <select value={form.businessCategory} onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}>
                <option value="">-- เลือกประเภทธุรกิจ --</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="ขนาดบริษัท">
              <select value={form.companySize} onChange={(e) => setForm({ ...form, companySize: e.target.value })}>
                <option value="">ไม่ได้ระบุ</option>
                {STATIC_OPTIONS.companySizes.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>

          <div className="divider" />
          <strong>ธุรกิจที่สนใจ (เลือกได้สูงสุด 3 หมวดจาก 9 หมวดเดียวกัน — Q14)</strong>
          <p className="muted">เลือกแล้ว {form.interestedCategories.length}/3</p>
          <div className="chip-grid">
            {categories.map((c) => (
              <label key={c} className={`chip ${form.interestedCategories.includes(c) ? "selected" : ""}`}>
                <input type="checkbox" checked={form.interestedCategories.includes(c)} onChange={() => toggleInterest(c)} />
                {c}
              </label>
            ))}
          </div>

          <div className="divider" />
          <strong>ความต้องการทางธุรกิจ (เลือกได้ 1 อย่างเท่านั้น — Q13)</strong>
          <div className="chip-grid">
            {STATIC_OPTIONS.businessNeeds.map((n) => (
              <label key={n} className={`chip ${form.businessNeed === n ? "selected" : ""}`}>
                <input type="radio" name="businessNeed" checked={form.businessNeed === n} onChange={() => setForm({ ...form, businessNeed: n })} />
                {n}
              </label>
            ))}
          </div>
          <p className="muted">เมื่อยืนยันการกรอกข้อมูล จะไม่สามารถแก้ไขข้อความที่กรอกไปทั้งหมดได้ (E18.4)</p>
          {error && <p className="alert err">{error}</p>}
          <div className="actions-row">
            <button className="btn btn-ghost" onClick={() => setStep(0)}>← ย้อนกลับ</button>
            <button className="btn btn-primary" onClick={submitForm}>ยืนยันส่งข้อมูล →</button>
          </div>
        </Card>
      )}

      {step === 2 && submittedProfile && (
        <Card title="ยืนยันส่งข้อมูลจับคู่ทางธุรกิจ" subtitle="ข้อมูลจะถูกส่งให้ผู้ดูแลระบบพิจารณา และแก้ไขไม่ได้อีก (E18.4)">
          <Badge tone={statusTone(submittedProfile.matchStatus)}>{submittedProfile.matchStatus}</Badge>
          <div className="detail-grid">
            <div><span>เลขที่ตั๋ว</span><b>{submittedProfile.ticketNumber}</b></div>
            <div><span>ชื่อ–นามสกุล</span><b>{submittedProfile.holderSnapshot.firstName} {submittedProfile.holderSnapshot.lastName}</b></div>
            <div><span>Email</span><b>{submittedProfile.holderSnapshot.email}</b></div>
            <div><span>เบอร์โทร</span><b>{submittedProfile.holderSnapshot.phone}</b></div>
            <div><span>ชื่อธุรกิจ / แบนด์</span><b>{dash(submittedProfile.businessName)}</b></div>
            <div><span>ตำแหน่งและบทบาท</span><b>{dash(submittedProfile.positionGroup)}</b></div>
            <div><span>ประเภทธุรกิจ</span><b>{dash(submittedProfile.businessCategory)}</b></div>
            <div><span>ขนาดบริษัท</span><b>{dash(submittedProfile.companySize)}</b></div>
            <div><span>ธุรกิจที่สนใจ</span><b>{submittedProfile.interestedCategories.length ? submittedProfile.interestedCategories.join(", ") : "ไม่ได้ระบุ"}</b></div>
            <div><span>ความต้องการทางธุรกิจ</span><b>{dash(submittedProfile.businessNeed)}</b></div>
          </div>
          <p className="muted">ระบบจะส่งอีเมลแจ้งผลการจับคู่หลังผู้ดูแลระบบยืนยันการจับคู่แล้วเท่านั้น</p>
          <button className="btn btn-ghost" onClick={() => { setStep(0); setSearched(false); setHolder(null); setForm({ businessName: "", positionGroup: "", businessCategory: "", companySize: "", interestedCategories: [], businessNeed: "" }); }}>
            ตรวจสอบตั๋วใบอื่น
          </button>
        </Card>
      )}
      {submittedProfile?.matchStatus === MATCH_STATUS.MATCHED && (
        <Card title="ผลการจับคู่">
          <Badge tone="ok">{MATCH_STATUS.MATCHED}</Badge>
        </Card>
      )}
    </>
  );
}
