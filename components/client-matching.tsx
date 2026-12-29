"use client";

import { Fragment, useEffect, useState } from "react";
import { Badge, Card, Field, Modal, Stepper, statusTone } from "@/components/common";
import { IconCheck, IconSearch } from "@/components/icons";
import {
  ORDER_STATUS,
  STATIC_OPTIONS,
  formatInterestedCategories,
  isOtherOption,
  type BusinessProfileDoc,
  type BusinessProfileRecord,
  type TicketHolder,
} from "@/lib/schema";
import { fmtDateTime } from "@/lib/format";
import { useApp } from "@/lib/store";

const MATCH_STEPS = ["ตรวจสอบข้อมูล", "กรอกข้อมูลธุรกิจ", "ส่งข้อมูล"];

type RequiredFieldKey =
  | "positionGroup"
  | "businessName"
  | "businessCategory"
  | "companySize"
  | "interestedCategories"
  | "interestedOther"
  | "businessNeed";

interface BusinessFormState {
  lineId: string;
  otherContact: string;
  businessName: string;
  positionGroup: string;
  businessCategory: string;
  companySize: string;
  website: string;
  bio: string;
  interestedCategories: string[];
  interestedOther: string;
  businessNeed: string;
}

interface MissingField {
  key: RequiredFieldKey;
  label: string;
  targetId: string;
  message: string;
}

/** ตรวจช่องบังคับกรอก (*) ทั้ง 6 หัวข้อ (+ ช่องระบุ "อื่น ๆ" เมื่อเลือกอื่น ๆ) */
function getMissingRequiredFields(form: BusinessFormState): MissingField[] {
  const missing: MissingField[] = [];
  if (!form.positionGroup) {
    missing.push({
      key: "positionGroup",
      label: "ตำแหน่ง / บทบาท",
      targetId: "bm-positionGroup",
      message: "ยังไม่ได้เลือกตำแหน่ง / บทบาท กรุณาเลือกตำแหน่งหรือบทบาทจากรายการ",
    });
  }
  if (!form.businessName.trim()) {
    missing.push({
      key: "businessName",
      label: "ชื่อธุรกิจ / แบรนด์",
      targetId: "bm-businessName",
      message: "ยังไม่ได้กรอกชื่อธุรกิจ / แบรนด์ กรุณาพิมพ์ชื่อธุรกิจหรือแบรนด์ของคุณ",
    });
  }
  if (!form.businessCategory) {
    missing.push({
      key: "businessCategory",
      label: "ประเภทธุรกิจ",
      targetId: "bm-businessCategory",
      message: "ยังไม่ได้เลือกประเภทธุรกิจ กรุณาเลือกประเภทธุรกิจจากรายการ",
    });
  }
  if (!form.companySize) {
    missing.push({
      key: "companySize",
      label: "ขนาดบริษัท",
      targetId: "bm-companySize",
      message: "ยังไม่ได้เลือกขนาดบริษัท กรุณาเลือกช่วงขนาดบริษัทจากรายการ",
    });
  }
  if (form.interestedCategories.length === 0) {
    missing.push({
      key: "interestedCategories",
      label: "ธุรกิจที่สนใจ",
      targetId: "bm-interested-group",
      message: "ยังไม่ได้เลือกธุรกิจที่สนใจ กรุณาเลือกอย่างน้อย 1 หมวด (สูงสุด 3 หมวด)",
    });
  }
  if (form.interestedCategories.some(isOtherOption) && !form.interestedOther.trim()) {
    missing.push({
      key: "interestedOther",
      label: "ธุรกิจที่สนใจ (อื่น ๆ)",
      targetId: "bm-interestedOther",
      message: "คุณเลือก “อื่น ๆ” ไว้ กรุณาระบุชื่อธุรกิจที่สนใจในช่องนี้",
    });
  }
  if (!form.businessNeed) {
    missing.push({
      key: "businessNeed",
      label: "ความต้องการทางธุรกิจ",
      targetId: "bm-need-group",
      message: "ยังไม่ได้เลือกความต้องการทางธุรกิจ กรุณาเลือก 1 ข้อที่ต้องการมากที่สุด",
    });
  }
  return missing;
}

/** เลื่อนจอและย้าย focus ไปยังช่องบังคับที่ยังขาด (ถ้าเป็นกลุ่ม ให้ focus ตัวเลือกแรกในกลุ่ม) */
function focusMissingTarget(targetId: string) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const inner = el.matches("input, select, textarea")
    ? el
    : (el.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled])") ?? el);
  if (inner instanceof HTMLElement) {
    inner.focus({ preventScroll: true });
  }
}

/** แถวข้อมูลในหน้ายืนยัน — ช่องที่ไม่ได้กรอกแสดง "ไม่ได้ระบุ" */
function FactRow({ label, value }: { label: string; value?: string }) {
  const filled = Boolean(value && value.trim());
  return (
    <div className="fact-row">
      <dt>{label}</dt>
      <dd className={filled ? "" : "empty"}>{filled ? value : "ไม่ได้ระบุ"}</dd>
    </div>
  );
}

/** แถวข้อมูลในหน้าส่งข้อมูลจับคู่ธุรกิจสำเร็จ (label 14px / value 16px หรือ chip แคปซูล) */
function DoneRow({ label, value }: { label: string; value?: string }) {
  const filled = Boolean(value && value.trim());
  return (
    <div className="match-done-row">
      <dt>{label}</dt>
      <dd>{filled ? value!.trim() : "ไม่ได้ระบุ"}</dd>
    </div>
  );
}

export function ClientMatching({
  prefill,
  onGoHome,
  onSubmittedChange,
}: {
  prefill?: { ticketNumber: string; phone: string } | null;
  onGoHome?: () => void;
  onSubmittedChange?: (done: boolean) => void;
}) {
  const { state, actions } = useApp();
  const [step, setStep] = useState(0);
  const [ticketNumber, setTicketNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [searched, setSearched] = useState(false);
  const [holder, setHolder] = useState<(TicketHolder & { packageName: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<BusinessFormState>({
    lineId: "",
    otherContact: "",
    businessName: "",
    positionGroup: "",
    businessCategory: "",
    companySize: "",
    website: "",
    bio: "",
    interestedCategories: [],
    interestedOther: "",
    businessNeed: "",
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittedProfile, setSubmittedProfile] = useState<BusinessProfileRecord | null>(null);
  const isSubmittedView = step === 2 && submittedProfile !== null;

  // แจ้ง Shell เมื่อเข้าหน้าส่งข้อมูลจับคู่ธุรกิจสำเร็จ (ซ่อน proto-strip / Footer ตามเลย์เอาต์หน้านี้) และคืนค่าเมื่อออกจากหน้า
  useEffect(() => {
    onSubmittedChange?.(isSubmittedView);
    return () => {
      onSubmittedChange?.(false);
    };
  }, [isSubmittedView, onSubmittedChange]);

  const missingFields = getMissingRequiredFields(form);
  const errorFor = (key: RequiredFieldKey) =>
    submitAttempted ? missingFields.find((m) => m.key === key)?.message : undefined;

  const categories = state.masterCategories.isActive
    ? state.masterCategories.options.filter((o) => o.isActive).map((o) => o.label)
    : [];

  /** เลือก "อื่น ๆ" อยู่หรือไม่ → แสดงช่องกรอกธุรกิจที่สนใจ */
  const otherInterestSelected = form.interestedCategories.some(isOtherOption);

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

  /** กดยืนยัน → ตรวจช่องบังคับ ถ้าไม่ครบแจ้งตำแหน่งที่ขาดและโฟกัสช่องแรก ถ้าครบเปิด Modal ยืนยัน */
  function requestSubmitForm() {
    setSubmitAttempted(true);
    setError(null);
    const missing = getMissingRequiredFields(form);
    if (missing.length > 0) {
      window.requestAnimationFrame(() => focusMissingTarget(missing[0].targetId));
      return;
    }
    if (!holder?.ticketNumber) {
      setError("ไม่พบข้อมูลผู้ถือตั๋ว กรุณากลับไปตรวจสอบเลขที่ตั๋วและเบอร์โทรศัพท์อีกครั้ง");
      return;
    }
    setConfirmOpen(true);
  }

  function confirmSubmitForm() {
    if (!holder?.ticketNumber) return;
    try {
      const created = actions.submitBusinessProfile({
        ticketNumber: holder.ticketNumber,
        lineId: form.lineId.trim() || undefined,
        otherContact: form.otherContact.trim() || undefined,
        businessName: form.businessName.trim(),
        positionGroup: form.positionGroup as BusinessProfileDoc["positionGroup"],
        businessCategory: form.businessCategory,
        companySize: form.companySize as BusinessProfileDoc["companySize"],
        website: form.website.trim() || undefined,
        bio: form.bio.trim() || undefined,
        interestedCategories: form.interestedCategories,
        interestedOther: otherInterestSelected ? form.interestedOther.trim() : undefined,
        businessNeed: form.businessNeed as BusinessProfileDoc["businessNeed"],
      });
      setConfirmOpen(false);
      setSubmittedProfile(created);
      setSubmitAttempted(false);
      setError(null);
      setStep(2);
    } catch (err) {
      setConfirmOpen(false);
      setError(err instanceof Error ? err.message : "ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่อีกครั้ง");
    }
  }

  /** รีเซ็ตทุกอย่างกลับไปหน้าตรวจสอบตั๋ว */
  function resetForm() {
    setStep(0);
    setSearched(false);
    setHolder(null);
    setSubmittedProfile(null);
    setError(null);
    setSubmitAttempted(false);
    setConfirmOpen(false);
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
      interestedOther: "",
      businessNeed: "",
    });
  }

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

          <form
            className="search-inline"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!ticketNumber.trim() || !phone.trim()) {
                setError("กรุณากรอกเลขที่ตั๋วและเบอร์โทรศัพท์ของผู้ถือตั๋วให้ครบทั้ง 2 ช่อง");
                setSearched(true);
                setHolder(null);
                return;
              }
              verifyTicket();
            }}
          >
            <Field label="เลขที่ตั๋ว" required>
              <input
                required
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
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSearched(false);
                }}
                placeholder="เช่น 0866666666"
              />
            </Field>
            <button type="submit" className={`btn ${holder ? "btn-ghost" : "btn-primary"}`}>
              <IconSearch size={16} />
              ตรวจสอบข้อมูลตั๋ว
            </button>
          </form>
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
                  <Badge tone="ok">พบข้อมูลตั๋ว</Badge>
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
                <button type="button" className="btn btn-primary" onClick={() => { setError(null); setStep(1); }}>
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
          <form
            onSubmit={(e) => {
              e.preventDefault();
              requestSubmitForm();
            }}
            noValidate
          >
            <div className="page-head">
              <div>
                <h1>ข้อมูลธุรกิจและความต้องการทางธุรกิจ</h1>
                <p>กรุณากรอกข้อมูลให้ครบถ้วน เพื่อใช้ในการจับคู่กับผู้เข้าร่วมงานที่มีความสนใจสอดคล้องกัน (หัวข้อที่มี * เป็นช่องบังคับกรอก)</p>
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
                  <Field
                    label="ตำแหน่ง / บทบาท"
                    required
                    error={errorFor("positionGroup")}
                    errorId="bm-positionGroup-error"
                  >
                    <select
                      id="bm-positionGroup"
                      required
                      value={form.positionGroup}
                      aria-invalid={Boolean(errorFor("positionGroup")) || undefined}
                      aria-describedby={errorFor("positionGroup") ? "bm-positionGroup-error" : undefined}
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
                  <Field
                    label="ชื่อธุรกิจ / แบรนด์"
                    required
                    error={errorFor("businessName")}
                    errorId="bm-businessName-error"
                  >
                    <input
                      id="bm-businessName"
                      required
                      value={form.businessName}
                      aria-invalid={Boolean(errorFor("businessName")) || undefined}
                      aria-describedby={errorFor("businessName") ? "bm-businessName-error" : undefined}
                      onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                      placeholder="ระบุชื่อธุรกิจหรือแบรนด์"
                    />
                  </Field>
                  <Field
                    label="ประเภทธุรกิจ"
                    required
                    error={errorFor("businessCategory")}
                    errorId="bm-businessCategory-error"
                  >
                    <select
                      id="bm-businessCategory"
                      required
                      value={form.businessCategory}
                      aria-invalid={Boolean(errorFor("businessCategory")) || undefined}
                      aria-describedby={errorFor("businessCategory") ? "bm-businessCategory-error" : undefined}
                      onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                    >
                      <option value="">เลือกประเภทธุรกิจ</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="ขนาดบริษัท"
                    required
                    error={errorFor("companySize")}
                    errorId="bm-companySize-error"
                  >
                    <select
                      id="bm-companySize"
                      required
                      value={form.companySize}
                      aria-invalid={Boolean(errorFor("companySize")) || undefined}
                      aria-describedby={errorFor("companySize") ? "bm-companySize-error" : undefined}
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
              <div className="section-card-head">ประเภทธุรกิจที่สนใจ <b className="req">*</b></div>
              <div className="section-card-body">
                <fieldset className="field-group">
                  <legend>ธุรกิจที่สนใจ <b className="req">*</b></legend>
                  <div className="small">ต้องเลือกอย่างน้อย 1 หมวด · สูงสุด 3 หมวด · เลือกแล้ว {form.interestedCategories.length}/3</div>
                  <div
                    className="chip-grid"
                    id="bm-interested-group"
                    role="group"
                    aria-required="true"
                    aria-invalid={Boolean(errorFor("interestedCategories")) || undefined}
                    aria-describedby={errorFor("interestedCategories") ? "bm-interestedCategories-error" : undefined}
                  >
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
                  {errorFor("interestedCategories") && (
                    <span id="bm-interestedCategories-error" className="field-error" role="alert">
                      {errorFor("interestedCategories")}
                    </span>
                  )}

                  {/* ช่องกรอกถัดลงมาจากแถวตัวเลือก "อื่น ๆ" (ใน Section เดียวกัน) — แสดงเฉพาะเมื่อเลือก "อื่น ๆ" */}
                  {otherInterestSelected && (
                    <div className="other-input">
                      <input
                        id="bm-interestedOther"
                        className="underline-input"
                        type="text"
                        required
                        value={form.interestedOther}
                        onChange={(e) => setForm({ ...form, interestedOther: e.target.value })}
                        placeholder="กรอกธุรกิจที่สนใจ"
                        aria-label="ระบุธุรกิจที่สนใจ (อื่น ๆ) *"
                        aria-required="true"
                        aria-invalid={Boolean(errorFor("interestedOther")) || undefined}
                        aria-describedby={errorFor("interestedOther") ? "bm-interestedOther-error" : undefined}
                        maxLength={80}
                        autoFocus
                      />
                      {errorFor("interestedOther") && (
                        <span id="bm-interestedOther-error" className="field-error" role="alert">
                          {errorFor("interestedOther")}
                        </span>
                      )}
                    </div>
                  )}
                </fieldset>

                <div className="divider" />

                <fieldset className="field-group">
                  <legend>ความต้องการทางธุรกิจ <b className="req">*</b></legend>
                  <div className="small">เลือกสิ่งที่คุณมองหามากที่สุด 1 อย่าง</div>
                  <div
                    className="chip-grid"
                    id="bm-need-group"
                    role="group"
                    aria-required="true"
                    aria-invalid={Boolean(errorFor("businessNeed")) || undefined}
                    aria-describedby={errorFor("businessNeed") ? "bm-businessNeed-error" : undefined}
                    style={{ marginBottom: 0 }}
                  >
                    {STATIC_OPTIONS.businessNeeds.map((n) => (
                      <label key={n} className={`chip ${form.businessNeed === n ? "selected" : ""}`}>
                        <input
                          type="radio"
                          name="businessNeed"
                          required
                          checked={form.businessNeed === n}
                          onChange={() => setForm({ ...form, businessNeed: n })}
                        />
                        {n}
                      </label>
                    ))}
                  </div>
                  {errorFor("businessNeed") && (
                    <span id="bm-businessNeed-error" className="field-error" role="alert" style={{ display: "block", marginTop: "0.4rem" }}>
                      {errorFor("businessNeed")}
                    </span>
                  )}
                </fieldset>
              </div>
            </div>

            <p className="small">เมื่อยืนยันการกรอกข้อมูลแล้ว จะไม่สามารถแก้ไขข้อมูลที่ส่งไปได้อีก</p>
            {submitAttempted && missingFields.length > 0 && (
              <div className="notice err" role="alert">
                <b>กรอกข้อมูลยังไม่ครบ — ยังขาด {missingFields.length} หัวข้อ:</b>{" "}
                {missingFields.map((m) => m.label).join(", ")}
              </div>
            )}
            {error && <p className="alert err" role="alert">{error}</p>}
            <div className="actions-row">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setSubmitAttempted(false);
                  setError(null);
                  setStep(0);
                }}
              >
                ย้อนกลับ
              </button>
              <button type="submit" className="btn btn-primary">
                ยืนยันการกรอกข้อมูล
              </button>
            </div>
          </form>

          {confirmOpen && (
            <Modal title="ยืนยันการส่งข้อมูลจับคู่ทางธุรกิจ" onClose={() => setConfirmOpen(false)}>
              <p className="muted" style={{ marginTop: 0 }}>
                ตรวจสอบข้อมูลก่อนส่ง (เมื่อยืนยันแล้วจะไม่สามารถแก้ไขข้อมูลที่ส่งไปได้อีก)
              </p>
              <dl className="fact-list">
                <FactRow label="เลขที่ตั๋ว" value={holder.ticketNumber} />
                <FactRow label="ตำแหน่ง / บทบาท" value={form.positionGroup} />
                <FactRow label="ชื่อธุรกิจ / แบรนด์" value={form.businessName.trim()} />
                <FactRow label="ประเภทธุรกิจ" value={form.businessCategory} />
                <FactRow label="ขนาดบริษัท" value={form.companySize} />
                <FactRow
                  label="ธุรกิจที่สนใจ"
                  value={formatInterestedCategories(form.interestedCategories, form.interestedOther.trim() || undefined).join(", ")}
                />
                <FactRow label="ความต้องการทางธุรกิจ" value={form.businessNeed} />
              </dl>
              <div className="actions-row">
                <button type="button" className="btn btn-ghost" onClick={() => setConfirmOpen(false)}>
                  ยกเลิก
                </button>
                <button type="button" className="btn btn-primary" onClick={confirmSubmitForm}>
                  <IconCheck size={16} />
                  ยืนยันส่งข้อมูล
                </button>
              </div>
            </Modal>
          )}
        </>
      )}

      {/* ---------------- Step 3: ส่งข้อมูลจับคู่ธุรกิจสำเร็จ (ขั้นที่ 3 จาก 3) ---------------- */}
      {step === 2 && submittedProfile && (
        <div className="match-done">
          {/* [3] หัวเรื่อง ชิดซ้าย ห่างจาก Stepper 32px */}
          <div className="match-done-head">
            <h1>ส่งข้อมูลจับคู่ธุรกิจเรียบร้อยแล้ว</h1>
            <p>
              ทีมงานได้รับข้อมูลของคุณแล้ว กรุณาตรวจสอบความถูกต้องของข้อมูลด้านล่าง เราจะจับคู่คุณกับผู้เข้าร่วมงานที่มีความสนใจสอดคล้องกัน และแจ้งผลทางอีเมล
            </p>
          </div>

          {/* [4] การ์ดสถานะ กว้าง 1152px เยื้องซ้าย 48px ขอบขวาเสมอเนื้อหา */}
          <section className="match-done-status" aria-label="สถานะการจับคู่">
            <div className="match-done-status-top">
              <span className="match-done-status-title">สถานะการจับคู่ :</span>
              <Badge tone={statusTone(submittedProfile.matchStatus)}>{submittedProfile.matchStatus}</Badge>
            </div>
            <div className="match-done-meta">
              <div className="match-done-meta-item">
                <span className="match-done-meta-label">ผู้ถือตั๋ว</span>
                <span className="match-done-meta-value">
                  {`${submittedProfile.holderSnapshot.firstName} ${submittedProfile.holderSnapshot.lastName}`.trim() || "ไม่ได้ระบุ"}
                </span>
              </div>
              <div className="match-done-meta-item">
                <span className="match-done-meta-label">เลขที่ตั๋ว</span>
                <span className="match-done-meta-value">{submittedProfile.ticketNumber}</span>
              </div>
              <div className="match-done-meta-item">
                <span className="match-done-meta-label">ยืนยันข้อมูลเมื่อ</span>
                <span className="match-done-meta-value">{fmtDateTime(submittedProfile.submittedAtMs)} น.</span>
              </div>
              <div className="match-done-meta-item match-done-meta-email">
                <span className="match-done-meta-label">ผลการจับคู่จะส่งไปที่</span>
                <span className="match-done-meta-value">{submittedProfile.holderSnapshot.email || "ไม่ได้ระบุ"}</span>
              </div>
            </div>
          </section>

          {/* [5] H2 ข้อมูลธุรกิจ + 3 หมวด (13 แถวข้อมูล) */}
          <h2 className="match-done-h2">ข้อมูลธุรกิจ</h2>
          <div className="match-done-sections">
            <section className="match-done-section">
              <div className="match-done-section-head">ข้อมูลผู้ติดต่อ</div>
              <dl className="match-done-list">
                <DoneRow
                  label="ชื่อ - นามสกุล"
                  value={`${submittedProfile.holderSnapshot.firstName} ${submittedProfile.holderSnapshot.lastName}`.trim()}
                />
                <DoneRow label="Email" value={submittedProfile.holderSnapshot.email} />
                <DoneRow label="เบอร์โทรศัพท์" value={submittedProfile.holderSnapshot.phone} />
                <DoneRow label="ตำแหน่ง / บทบาท" value={submittedProfile.positionGroup} />
                <DoneRow label="Line ID" value={submittedProfile.lineId} />
                <DoneRow label="ช่องทางการติดต่ออื่น" value={submittedProfile.otherContact} />
              </dl>
            </section>

            <section className="match-done-section">
              <div className="match-done-section-head">ข้อมูลธุรกิจ</div>
              <dl className="match-done-list">
                <DoneRow label="ชื่อธุรกิจ / แบรนด์" value={submittedProfile.businessName} />
                <DoneRow label="ประเภทธุรกิจ" value={submittedProfile.businessCategory} />
                <DoneRow label="ขนาดบริษัท" value={submittedProfile.companySize} />
                <DoneRow label="ลิงก์เว็บไซต์ / เพจธุรกิจ" value={submittedProfile.website} />
                <DoneRow label="แนะนำธุรกิจโดยย่อ" value={submittedProfile.bio} />
              </dl>
            </section>

            <section className="match-done-section">
              <div className="match-done-section-head">ประเภทธุรกิจที่สนใจ</div>
              <dl className="match-done-list">
                <div className="match-done-row">
                  <dt>ธุรกิจที่สนใจ</dt>
                  <dd>
                    <div className="match-done-chips">
                      {formatInterestedCategories(
                        submittedProfile.interestedCategories,
                        submittedProfile.interestedOther,
                      ).map((c) => (
                        <Fragment key={c}>
                          <span className="match-done-chip">{c}</span>
                          {" "}
                        </Fragment>
                      ))}
                    </div>
                  </dd>
                </div>
                <div className="match-done-row">
                  <dt>ความต้องการทางธุรกิจ</dt>
                  <dd>
                    <div className="match-done-chips">
                      <span className="match-done-chip">{submittedProfile.businessNeed}</span>
                    </div>
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* [6] ปุ่มกึ่งกลาง ห่างจากตาราง 32px ห่างขอบล่างหน้า 48px */}
          <div className="match-done-actions">
            <button
              type="button"
              className="btn btn-primary match-done-home-btn"
              onClick={() => (onGoHome ? onGoHome() : resetForm())}
            >
              กลับหน้าหน้าหลัก
            </button>
          </div>
        </div>
      )}
    </>
  );
}
