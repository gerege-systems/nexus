/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The words of signing one PDF: the chosen file's fields and pages, the wait,
// and the signer's own signature and stamp. Registered with the rest of esign
// (src/shared/i18n/apps/esign.ts); a file of its own so addons/esign.ts stays
// under the length the structure test allows.
export const esignDocument = {
  // ─── The chosen PDF: its fields and its pages (sign-form, document-view) ────
  "esign.action.other_file": { mn: "Өөр файл сонгох", en: "Choose another file" },
  "esign.view.fields": { mn: "ТАЛБАР", en: "FIELDS" },
  "esign.view.already_signed": { mn: "Өмнө нь гарын үсэг зурсан баримт", en: "This document is already signed" },
  "esign.message.already_signed": {
    mn: "Та e-ID-ээрээ гарын үсгээ нэмж болно. Гарын үсэг, тамганы зураг нэмбэл өмнөх гарын үсэг хүчингүй болох тул энд нэмэхгүй.",
    en: "You can add your signature with e-ID. A signature or stamp image would break the earlier signature, so none is added here.",
  },
  "esign.field.mark_signature": { mn: "Гарын үсэг", en: "Signature" },
  "esign.field.mark_stamp": { mn: "Тамга", en: "Stamp" },
  "esign.message.drag_field": { mn: "Баримт руу чирж тавина.", en: "Drag one onto the document." },
  "esign.action.first_page": { mn: "Эхний хуудас", en: "First page" },
  "esign.action.last_page": { mn: "Сүүлийн хуудас", en: "Last page" },
  "esign.action.sign_document": { mn: "Гарын үсэг зурах", en: "Sign" },
  "esign.message.sign_document_hint": { mn: "e-ID аппдаа PIN2-оор баталгаажуулна", en: "You confirm with PIN2 in your e-ID app" },
  "esign.step.wait_prepare": { mn: "Баримтыг бэлтгэж байна", en: "Preparing the document" },
  "esign.message.wait_prepare": {
    mn: "Гарын үсгийн гэрчилгээг e-ID-ээс уншиж, баталгаажуулах хуудас ба гарын үсгийн хэсгийг нэмж байна.",
    en: "Reading your signing certificate from e-ID, and adding the verification page and the signature field.",
  },
  "esign.step.wait_phone": { mn: "Утсаа хүлээж байна", en: "Waiting for your phone" },
  "esign.message.wait_phone": {
    mn: "Утсандаа ирсэн мэдэгдлийг нээж PIN2-оор баталгаажуулна уу.",
    en: "Open the notification on your phone and confirm with PIN2.",
  },
  "esign.step.wait_sign": { mn: "Гарын үсэг зурж байна", en: "Signing" },
  "esign.message.wait_sign": {
    mn: "Цагийн тэмдэг ба гэрчилгээний хүчинтэй эсэхийн мэдээллийг (OCSP/CRL) нэмж, e-ID-д бүртгэж байна.",
    en: "Adding the timestamp and the certificate's validity data (OCSP/CRL), and recording the signature with e-ID.",
  },
  "esign.message.pages_n": { mn: "{n} хуудас", en: "Pages: {n}" },
  "esign.action.reset_position": { mn: "Анхны байрлал", en: "Original position" },
  "esign.action.zoom_out": { mn: "Жижигрүүлэх", en: "Zoom out" },
  "esign.action.zoom_in": { mn: "Томруулах", en: "Zoom in" },
  "esign.view.document": { mn: "Баримт", en: "Document" },
  "esign.message.loading_document": { mn: "Баримтыг ачаалж байна…", en: "Loading the document…" },
  "esign.view.page_n": { mn: "{page}-р хуудас", en: "Page {page}" },
  "esign.view.eid_stamp": { mn: "e-ID гарын үсэг · QR", en: "e-ID signature · QR" },
  "esign.message.eid_stamp_drag": {
    mn: "e-ID гарын үсгийн байрлал — чирж зөөнө",
    en: "Where the e-ID signature goes — drag to move it",
  },
  "esign.message.signature_drag": { mn: "Гарын үсэг — чирж зөөнө", en: "Signature — drag to move it" },
  "esign.message.stamp_drag": { mn: "Тамга — чирж зөөнө", en: "Stamp — drag to move it" },
  "esign.action.all_pages": { mn: "Бүх хуудсанд", en: "Every page" },
  "esign.action.remove_mark": { mn: "Хасах", en: "Remove" },

  // ─── The signer's own signature and stamp, adopted as images (adopt-mark) ───
  "esign.view.adopt_signature": { mn: "Гарын үсгээ батлах", en: "Adopt your signature" },
  "esign.view.adopt_stamp": { mn: "Тамга батлах", en: "Adopt a stamp" },
  "esign.message.adopt_signature_hint": {
    mn: "Гарын үсгээ сонгох, зурах эсвэл оруулна уу.",
    en: "Choose a style, draw your signature or upload it.",
  },
  "esign.message.adopt_stamp_hint": {
    mn: "Баримтад дарах тамгаа үүсгэх эсвэл оруулна уу.",
    en: "Create the stamp you put on documents, or upload it.",
  },
  "esign.action.adopt_style": { mn: "Загвар сонгох", en: "Choose a style" },
  "esign.action.adopt_draw": { mn: "Зурах", en: "Draw" },
  "esign.action.adopt_create": { mn: "Үүсгэх", en: "Create" },
  "esign.action.adopt_upload": { mn: "Оруулах", en: "Upload" },
  "esign.field.department": { mn: "Хэлтэс (заавал биш)", en: "Department (optional)" },
  "esign.field.stamp_shape": { mn: "Хэлбэр", en: "Shape" },
  "esign.field.shape_round": { mn: "Дугуй", en: "Round" },
  "esign.field.shape_square": { mn: "Дөрвөлжин", en: "Square" },
  "esign.view.preview": { mn: "УРЬДЧИЛАН ХАРАХ", en: "PREVIEW" },
  "esign.message.adopt_consent_signature": {
    mn: "«Батлах» дарснаар энэ тэмдэг нь миний гарын үсгийн цахим дүрс болохыг зөвшөөрнө. Баримтын хүчинтэй гарын үсэг нь e-ID-ийн PIN2 гарын үсэг хэвээр.",
    en: "By pressing «Adopt» I agree that this mark is the electronic image of my signature. The document's valid signature is still the e-ID PIN2 signature.",
  },
  "esign.message.adopt_consent_stamp": {
    mn: "«Батлах» дарснаар энэ тэмдэг нь миний тамганы цахим дүрс болохыг зөвшөөрнө. Баримтын хүчинтэй гарын үсэг нь e-ID-ийн PIN2 гарын үсэг хэвээр.",
    en: "By pressing «Adopt» I agree that this mark is the electronic image of my stamp. The document's valid signature is still the e-ID PIN2 signature.",
  },
  "esign.action.adopt": { mn: "Батлах", en: "Adopt" },
  "esign.action.pick_image": { mn: "Зураг сонгох", en: "Choose an image" },
  "esign.message.pick_image_again": { mn: "Өөр зураг сонгох бол дахин дарна уу", en: "Press again to choose another image" },
  "esign.message.drop_image": { mn: "эсвэл энд чирж оруулна уу · PNG, JPG, 1 MB хүртэл", en: "or drop it here · PNG, JPG, up to 1 MB" },
  "esign.message.image_too_big": { mn: "Зураг 1 MB-аас том байна", en: "The image is larger than 1 MB" },
} as const;
