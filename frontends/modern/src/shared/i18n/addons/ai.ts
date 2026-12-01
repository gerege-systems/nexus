/**
 * ai — The AI copilot and the tenant's answering scope: its system prompt and
 * the knowledge the assistant is allowed to draw on.
 */
export const ai = {
  "ai.view.title": { mn: "AI Туслах", en: "AI Copilot" },
  "ai.view.subtitle": { mn: "{brand} AI туслах", en: "{brand} AI Assistant" },
  "ai.view.placeholder": { mn: "AI туслахаас асуу...", en: "Ask AI Copilot..." },
  // Shown under the panel title. Was a hard-coded English literal in
  // AICopilot.tsx; it names the model and the guarantee that tools stay inside
  // the current tenant, so it belongs in the dictionary like everything else.
  "ai.view.suggest": { mn: "Санал болгох", en: "Suggestions" },
  "ai.view.source": { mn: "Эх сурвалж", en: "Source" },
  "ai.view.engine_note": { mn: "Gemini · зөвхөн энэ байгууллагад", en: "Gemini · this organisation only" },
  "ai.view.tab_chat": { mn: "AI чат", en: "Chat" },
  "ai.view.tab_translate": { mn: "Орчуулга", en: "Translate" },
  "ai.view.translate_placeholder": { mn: "Орчуулах текст…", en: "Text to translate…" },
  "ai.view.settings_title": { mn: "AI тохиргоо", en: "AI settings" },
  "ai.view.settings_subtitle": {
    mn: "Тухайн байгууллагын AI хариулах хүрээ, заавар болон мэдлэгийн санг удирдана.",
    en: "The answering scope, instructions and knowledge base this tenant's assistant works from.",
  },
  "ai.view.system_prompt": { mn: "Системийн заавар", en: "System prompt" },
  "ai.view.knowledge": { mn: "Мэдлэгийн сан", en: "Knowledge base" },

  "ai.field.target_language": { mn: "Зорилтот хэл", en: "Target language" },
  "ai.field.knowledge_title": { mn: "Гарчиг", en: "Title" },
  "ai.field.source_url": { mn: "Эх сурвалж URL", en: "Source URL" },
  "ai.field.knowledge_content": { mn: "AI ашиглах баталгаатай мэдээлэл", en: "Verified information the assistant may use" },

  "ai.scope.global": { mn: "Үндсэн", en: "Default" },
  "ai.scope.tenant": { mn: "Байгууллагын", en: "Tenant" },

  "ai.action.listen": { mn: "Сонсох", en: "Listen" },
  "ai.action.add_knowledge": { mn: "Мэдлэг нэмэх", en: "Add knowledge" },
  "ai.action.new_chat": { mn: "Шинэ яриа", en: "New chat" },
  "ai.action.translate": { mn: "Орчуулах", en: "Translate" },
  // The panel's ready questions, sent as they are.
  "ai.suggest.apps": { mn: "Ямар апп суулгасан бэ?", en: "Which apps are installed?" },
  "ai.suggest.audit": { mn: "Сүүлийн аудит", en: "The latest audit" },

  "ai.message.greeting": {
    mn: "Сайн байна уу. Байгууллагын өгөгдөл, харилцагч, системийн ажиллагааны талаар асуугаарай.",
    en: "Hello. Ask me about your organization data, stock, contacts or how the system works.",
  },
  "ai.message.voice_message": { mn: "🎙 Дуут мессеж", en: "🎙 Voice message" },
  "ai.message.microphone_denied": { mn: "Микрофонд хандах боломжгүй байна.", en: "The microphone is not available." },
  "ai.message.request_failed": { mn: "AI хүсэлт амжилтгүй боллоо.", en: "The AI request failed." },
  // Why the assistant could not answer (backend workspace/ai fail.go reason).
  "ai.error.balance": {
    mn: "Туслахын AI-ийн үлдэгдэл хүрэлцэхгүй байна. Token Hub-аа цэнэглээд (app.tokenhub.mn/wallet) дахин оролдоно уу.",
    en: "The assistant's AI balance has run out. Top up Token Hub (app.tokenhub.mn/wallet) and try again.",
  },
  "ai.error.key": {
    mn: "AI-ийн түлхүүр хүчингүй байна. «Интеграц»-аас Token Hub-ийг дахин холбоно уу.",
    en: "The AI key was refused. Connect Token Hub again under Integrations.",
  },
  "ai.error.busy": {
    mn: "Туслах одоо ачаалалтай байна. Түр хүлээгээд дахин оролдоно уу.",
    en: "The assistant is busy. Wait a moment and try again.",
  },
  "ai.error.unavailable": {
    mn: "Туслах одоохондоо хариулж чадахгүй байна. Түр хүлээгээд дахин оролдоно уу.",
    en: "The assistant cannot answer right now. Wait a moment and try again.",
  },
  "ai.message.processing": { mn: "AI боловсруулж байна…", en: "The assistant is working…" },
  "ai.message.prompt_saved": { mn: "AI заавар хадгалагдлаа", en: "The prompt was saved" },
  "ai.message.knowledge_added": { mn: "Мэдлэг нэмэгдлээ", en: "The knowledge entry was added" },
} as const;
