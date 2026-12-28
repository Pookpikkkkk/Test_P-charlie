"use client";

import { useEffect, useState } from "react";
import { Badge, Card, Field, Stepper, statusTone } from "@/components/common";
import { IconSearch } from "@/components/icons";
import {
  MATCH_STATUS,
  ORDER_STATUS,
  STATIC_OPTIONS,
  type BusinessProfileDoc,
  type BusinessProfileRecord,
  type TicketHolder,
} from "@/lib/schema";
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
    lineId: "",
    otherContact: "",
    businessName: "",
    positionGroup: "",
    businessCategory: "",
    companySize: "",
    website: "",
    bio: "",
    interestedCategories: [] as string[],
    businessNeed: "",
  });
  const [submittedProfile, setSubmittedProfile] = useState<BusinessProfileRecord | null>(null);

  const categories = state.masterCategories.isActive
    ? state.masterCategories.options.filter((o) => o.isActive).map((o) => o.label)
    : [];

  // ตัวอย่างเลขตั๋วที่ออกแล้วจากข้อมูลจริง (เลขสุ่ม 10 ตัว — ไม่ hardcode)
  const demoTicket = state.orders
    .find((o) => o.status === ORDER_STATUS.PAYMENT_APPROVED)
    ?.ticketHolders.find((h) => h.ticketNumber);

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
      if (!exists && f.interestedCategories.length >= 3) return f;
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
      lineId: form.lineId.trim() || undefined,
      otherContact: form.otherContact.trim() || undefined,
      businessName: form.businessName.trim(),
      positionGroup: form.positionGroup as BusinessProfileDoc["positionGroup"],
      businessCategory: form.businessCategory,
      companySize: form.companySize as BusinessProfileDoc["companySize"],
      website: form.website.trim() || undefined,
      bio: form.bio.trim() || undefined,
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
      {/* Stepper แสดงเฉพาะขั้นตอนถัดไป — หน้าตรวจสอบเลขที่ตั๋ว/เบอร์โทร (step 0) ยังไม่แสดงเส้น Step Indicator */}
      {step > 0 && <Stepper steps={MATCH_STEPS} current={step} />}

      {/* ---------------- Step 1: ตรวจสอบข้อมูลตั๋ว ---------------- */}
      {step === 0 && (
        <>
          <div className="page-head">
            <div>
              <h1>จับคู่ทางธุรกิจ (Business Matching)</h1>
              <p>กรอกเลขที่ตั๋วและเบอร์โทรศัพท์ของผู้ถือตั๋ว เพื่อยืนยันสิทธิ์ก่อนกรอกข้อมูลธุรกิจ</p>
            </div>
          </div>

          <div className="search-inline">
            <Field label="เลขที่ตั๋ว" required>
              <input
                value={ticketNumber}
                onChange={(e) => {
                  setTicketNumber(e.target.value);
                  setSearched(false);
                }}
                placeholder={`เช่น ${demoTicket?.ticketNumber ?? "กรอกเลขที่ตั๋ว"}`}
              />
            </Field>
            <Field label="เบอร์โทรศัพท์ของผู้ถือตั๋ว" required>
              <input
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSearched(false);
                }}
                placeholder="เช่น 0866666666"
              />
            </Field>
            <button type="button" className="btn btn-primary" onClick={() => verifyTicket()}>
              <IconSearch size={16} />
              ตรวจสอบข้อมูลตั๋ว
            </button>
          </div>
          <p className="small">
            ตัวอย่างเลขตั๋วที่ออกแล้ว: <code>{demoTicket?.ticketNumber ?? "-"}</code> / เบอร์ <code>{demoTicket?.phone ?? "-"}</code>
          </p>

          {searched && !holder && (
            <div className="notice err" role="alert">
              <b>ไม่พบข้อมูลตั๋ว</b> — กรุณาตรวจสอบเลขที่ตั๋วและเบอร์โทรศัพท์ให้ตรงกับข้อมูลตอนสั่งซื้อ
            </div>
          )}

          {holder && (
            <Card className="mt-card">
              <div className="card-head">
                <div>
                  <Badge tone="ok">✓ พบข้อมูลตั๋ว</Badge>
                  <h2 style={{ marginTop: "0.5rem", marginBottom: 0 }}>{holder.ticketNumber}</h2>
                </div>
                <Badge tone="navy">{holder.packageName}</Badge>
              </div>
              <div className="summary-inset" style={{ maxWidth: "none", margin: "0.75rem 0 1.15rem" }}>
                <div className="summary-inset-row">
                  <span>ชื่อ - นามสกุล</span>
                  <b>{holder.firstName} {holder.lastName}</b>
                </div>
                <div className="summary-inset-row">
                  <span>Email</span>
                  <b>{holder.email}</b>
                </div>
                <div className="summary-inset-row">
                  <span>เบอร์โทรศัพท์</span>
                  <b>{holder.phone}</b>
                </div>
                <div className="summary-inset-row">
                  <span>ปีที่จบการศึกษา</span>
                  <b>พ.ศ. {holder.graduationYear}</b>
                </div>
              </div>
              <div className="actions-row">
                <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>
                  กรอกข้อมูลธุรกิจ →
                </button>
              </div>
            </Card>
          )}
        </>
      )}

      {/* ---------------- Step 2: กรอกข้อมูลธุรกิจ (346:1050) ---------------- */}
      {step === 1 && holder && (
        <>
          <div className="page-head">
            <div>
              <h1>ข้อมูลธุรกิจและความต้องการทางธุรกิจ</h1>
              <p>กรุณากรอกข้อมูลให้ครบถ้วน เพื่อใช้ในการจับคู่กับผู้เข้าร่วมงานที่มีความสนใจสอดคล้องกัน</p>
            </div>
          </div>

          <div className="section-card">
            <div className="section-card-head">ข้อมูลผู้ติดต่อ</div>
            <div className="section-card-body">
              <div className="form-grid" style={{ marginBottom: 0 }}>
                <Field label="ชื่อ - นามสกุล">
                  <input value={`${holder.firstName} ${holder.lastName}`} disabled />
                </Field>
                <Field label="Email">
                  <input value={holder.email} disabled />
                </Field>
                <Field label="เบอร์โทรศัพท์">
                  <input value={holder.phone} disabled />
                </Field>
                <Field label="ตำแหน่ง / บทบาท">
                  <select
                    value={form.positionGroup}
                    onChange={(e) => setForm({ ...form, positionGroup: e.target.value })}
                  >
                    <option value="">เลือกตำแหน่ง / บทบาท</option>
                    {STATIC_OPTIONS.positions.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Line ID">
                  <input
                    value={form.lineId}
                    onChange={(e) => setForm({ ...form, lineId: e.target.value })}
                    placeholder="กรอก Line ID (ไม่บังคับ)"
                  />
                </Field>
                <Field label="ช่องทางการติดต่ออื่น">
                  <input
                    value={form.otherContact}
                    onChange={(e) => setForm({ ...form, otherContact: e.target.value })}
                    placeholder="วางลิงก์ช่องทางติดต่อของคุณ (ไม่บังคับ)"
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="section-card">
            <div className="section-card-head">ข้อมูลธุรกิจ</div>
            <div className="section-card-body">
              <div className="form-grid" style={{ marginBottom: 0 }}>
                <Field label="ชื่อธุรกิจ / แบรนด์">
                  <input
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    placeholder="ระบุชื่อธุรกิจหรือแบรนด์"
                  />
                </Field>
                <Field label="ประเภทธุรกิจ" required>
                  <select
                    value={form.businessCategory}
                    onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                  >
                    <option value="">เลือกประเภทธุรกิจ</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="ขนาดบริษัท">
                  <select
                    value={form.companySize}
                    onChange={(e) => setForm({ ...form, companySize: e.target.value })}
                  >
                    <option value="">เลือกขนาดบริษัท</option>
                    {STATIC_OPTIONS.companySizes.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="ลิงก์เว็บไซต์หรือเพจธุรกิจ">
                  <input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="วางลิงก์เว็บไซต์หรือเพจธุรกิจ (ไม่บังคับ)"
                  />
                </Field>
                <Field label="แนะนำธุรกิจโดยย่อ" className="form-grid-full">
                  <textarea
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    placeholder="เล่าให้คู่ธุรกิจรู้จักคุณใน 1-2 ประโยค"
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="section-card">
            <div className="section-card-head">ประเภทธุรกิจที่สนใจ</div>
            <div className="section-card-body">
              <div>
                <strong>ธุรกิจที่สนใจ</strong>
                <div className="small">เลือกได้สูงสุด 3 หมวด · เลือกแล้ว {form.interestedCategories.length}/3</div>
                <div className="chip-grid">
                  {categories.map((c) => (
                    <label
                      key={c}
                      className={`chip ${form.interestedCategories.includes(c) ? "selected" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={form.interestedCategories.includes(c)}
                        onChange={() => toggleInterest(c)}
                      />
                      {c}
                    </label>
                  ))}
                </div>
              </div>

              <div className="divider" />

              <div>
                <strong>ความต้องการทางธุรกิจ <span className="req">*</span></strong>
                <div className="small">เลือกสิ่งที่คุณมองหามากที่สุด 1 อย่าง</div>
                <div className="chip-grid" style={{ marginBottom: 0 }}>
                  {STATIC_OPTIONS.businessNeeds.map((n) => (
                    <label key={n} className={`chip ${form.businessNeed === n ? "selected" : ""}`}>
                      <input
                        type="radio"
                        name="businessNeed"
                        checked={form.businessNeed === n}
                        onChange={() => setForm({ ...form, businessNeed: n })}
                      />
                      {n}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <p className="small">เมื่อยืนยันการกรอกข้อมูลแล้ว จะไม่สามารถแก้ไขข้อมูลที่ส่งไปได้อีก</p>
          {error && <p className="alert err" role="alert">{error}</p>}
          <div className="actions-row">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
              ย้อนกลับ
            </button>
            <button type="button" className="btn btn-primary" onClick={submitForm}>
              ยืนยันการกรอกข้อมูล
            </button>
          </div>
        </>
      )}

      {/* ---------------- Step 3: ส่งข้อมูลสำเร็จ ---------------- */}
      {step === 2 && submittedProfile && (
        <Card>
          <div className="card-head">
            <div>
              <h2 style={{ marginBottom: "0.2rem" }}>ส่งข้อมูลจับคู่ทางธุรกิจสำเร็จ</h2>
              <p className="muted" style={{ marginBottom: 0 }}>
                ข้อมูลจะถูกส่งให้ผู้ดูแลระบบพิจารณา และไม่สามารถแก้ไขได้อีก
              </p>
            </div>
            <Badge tone={statusTone(submittedProfile.matchStatus)}>{submittedProfile.matchStatus}</Badge>
          </div>

          <div className="summary-inset" style={{ maxWidth: "none", margin: "0.85rem 0 1.1rem" }}>
            <div className="summary-inset-row"><span>เลขที่ตั๋ว</span><b>{submittedProfile.ticketNumber}</b></div>
            <div className="summary-inset-row"><span>ชื่อ–นามสกุล</span><b>{submittedProfile.holderSnapshot.firstName} {submittedProfile.holderSnapshot.lastName}</b></div>
            <div className="summary-inset-row"><span>Email</span><b>{submittedProfile.holderSnapshot.email}</b></div>
            <div className="summary-inset-row"><span>เบอร์โทร</span><b>{submittedProfile.holderSnapshot.phone}</b></div>
            <div className="summary-inset-row"><span>ชื่อธุรกิจ / แบรนด์</span><b>{dash(submittedProfile.businessName)}</b></div>
            <div className="summary-inset-row"><span>ตำแหน่งและบทบาท</span><b>{dash(submittedProfile.positionGroup)}</b></div>
            <div className="summary-inset-row"><span>ประเภทธุรกิจ</span><b>{dash(submittedProfile.businessCategory)}</b></div>
            <div className="summary-inset-row"><span>ขนาดบริษัท</span><b>{dash(submittedProfile.companySize)}</b></div>
            <div className="summary-inset-row"><span>ธุรกิจที่สนใจ</span><b>{submittedProfile.interestedCategories.length ? submittedProfile.interestedCategories.join(", ") : "ไม่ได้ระบุ"}</b></div>
            <div className="summary-inset-row"><span>ความต้องการทางธุรกิจ</span><b>{dash(submittedProfile.businessNeed)}</b></div>
          </div>

          <div className="notice info">
            ระบบจะส่งอีเมลแจ้งผลการจับคู่หลังผู้ดูแลระบบยืนยันการจับคู่แล้วเท่านั้น
          </div>

          <div className="actions-row">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setStep(0);
                setSearched(false);
                setHolder(null);
                setForm({
                  lineId: "",
                  otherContact: "",
                  businessName: "",
                  positionGroup: "",
                  businessCategory: "",
                  companySize: "",
                  website: "",
                  bio: "",
                  interestedCategories: [],
                  businessNeed: "",
                });
              }}
            >
              ตรวจสอบตั๋วใบอื่น
            </button>
          </div>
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
