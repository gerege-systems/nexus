/**
 * integrations — Connections and webhooks to external systems.
 */
export const integrations = {
  "integrations.view.title": { mn: "Холболт", en: "Connections" },
  "integrations.view.create_title": { mn: "Интеграц холбогч бүртгэх", en: "Register Integration Connector" },

  "integrations.field.type": { mn: "Интеграцын төрөл", en: "Integration Type" },
  "integrations.field.name_placeholder": { mn: "жишээ: Борлуулалтын Webhook", en: "e.g. Sales Webhook" },
  "integrations.field.secret": { mn: "Нууц түлхүүр (гарын үсэг)", en: "Secret Key (Signing)" },
  "integrations.field.secret_placeholder": { mn: "HMAC нууц түлхүүр (заавал бус)", en: "Optional HMAC secret" },

  "integrations.type.webhook": { mn: "Webhook хүлээн авагч", en: "Webhook Listener" },
  "integrations.type.government_gateway": { mn: "Төрийн гарц", en: "Government Gateway" },
  "integrations.type.payment_gateway": { mn: "Төлбөрийн гарц", en: "Payment Gateway" },
  "integrations.type.custom_rest": { mn: "Захиалгат REST хаяг", en: "Custom REST Endpoint" },

  "integrations.action.create": { mn: "Интеграц нэмэх", en: "Add Integration" },

  "integrations.message.loading": { mn: "Интеграцуудыг ачаалж байна...", en: "Loading integrations..." },

  "integrations.view.subtitle": {
    mn: "Google Drive, Google Meet, Dropbox дансаа холбож, баримт ба уулзалтаа автоматжуулна",
    en: "Connect your Google Drive, Google Meet and Dropbox accounts for documents and meetings",
  },

  "integrations.field.name": { mn: "Интеграцын нэр", en: "Integration Name" },
  "integrations.field.target_url": { mn: "Хүлээн авах хаяг (URL)", en: "Target Endpoint URL" },

  "integrations.action.register": { mn: "Холбогч бүртгэх", en: "Register Connector" },

  "integrations.message.register_failed": { mn: "Интеграц бүртгэж чадсангүй", en: "Failed to register integration" },

  "integrations.type.google_drive": { mn: "Google Drive", en: "Google Drive" },
  "integrations.type.dropbox": { mn: "Dropbox", en: "Dropbox" },
  "integrations.type.google_meet": { mn: "Google Meet", en: "Google Meet" },
  "integrations.type.tokenhub": { mn: "Token Hub", en: "Token Hub" },

  "integrations.field.connected_account": { mn: "Холбогдсон бүртгэл", en: "Connected account" },
  "integrations.field.drive_folder": { mn: "Хадгалах хавтасны ID (заавал бус)", en: "Destination folder ID (optional)" },
  "integrations.field.drive_folder_placeholder": { mn: "хоосон бол Drive-ийн үндсэн хавтас", en: "empty means the Drive root" },
  "integrations.field.dropbox_folder": { mn: "Хадгалах хавтасны зам (заавал бус)", en: "Destination folder path (optional)" },
  "integrations.field.dropbox_folder_placeholder": { mn: "жишээ: Гэрээ/2026", en: "e.g. Contracts/2026" },
  "integrations.field.calendar_id": { mn: "Календарийн ID (заавал бус)", en: "Calendar ID (optional)" },
  "integrations.field.auto_export": {
    mn: "Гарын үсэг зурсан баримтыг энэ хаяг руу автоматаар хадгалах",
    en: "File every newly signed document here automatically",
  },

  "integrations.action.connect": { mn: "Холбох", en: "Connect" },
  "integrations.action.disconnect": { mn: "Салгах", en: "Disconnect" },

  "integrations.state.unavailable": { mn: "тохируулаагүй", en: "not set up" },

  "integrations.message.empty": { mn: "Одоогоор интеграц бүртгээгүй байна.", en: "No integrations registered yet." },
  "integrations.message.not_connected": { mn: "Бүртгэл холбогдоогүй байна", en: "No account connected yet" },
  "integrations.message.connected": { mn: "{name} амжилттай холбогдлоо.", en: "{name} is connected." },
  "integrations.message.auto_export_on": { mn: "Автомат хадгалалт идэвхтэй", en: "Automatic filing is on" },
  // Saving a credential needs a key to seal it with. Saying so here beats
  // letting the save fail with the same sentence.
  "integrations.view.catalog_title": { mn: "Холбох боломжтой үйлчилгээ", en: "Services you can connect" },
  "integrations.state.ready": { mn: "Бэлэн", en: "Ready" },
  "integrations.state.connected": { mn: "Холбогдсон", en: "Connected" },
  "integrations.drive.title": { mn: "Google Drive — файлууд", en: "Google Drive — files" },
  "integrations.drive.lede": {
    mn: "Энэ платформоос Drive-д хадгалсан файлууд. Хавтас байхгүй бол эхний хадгалалтаар үүснэ.",
    en: "Files this platform has put in your Drive. The folder is made on the first save.",
  },
  "integrations.drive.upload": { mn: "Файл хадгалах", en: "Save a file" },
  "integrations.drive.empty": { mn: "Одоогоор файл алга.", en: "No files yet." },
  "integrations.drive.failed": {
    mn: "Drive хүсэлтийг хүлээж авсангүй — дахин оролдоно уу",
    en: "Drive did not accept the request — try again",
  },
  "integrations.drive.open": { mn: "Нээх", en: "Open" },
  "integrations.drive.download": { mn: "Татах", en: "Download" },
  "integrations.drive.files": { mn: "Файлууд", en: "Files" },
  "integrations.drive.folder": { mn: "Хавтас:", en: "Folder:" },
  "integrations.state.platform": { mn: "Платформоос", en: "From the platform" },
  "integrations.message.platform_needs": {
    mn: "Платформын админ Админ консол → Тохиргоо → Холболтууд хэсэгт хаяг, түлхүүрийг нь оруулмагц бүх байгууллагад идэвхжинэ.",
    en: "Turns on for every organisation once the platform's administrator enters its address and key under Admin console → Settings → Integrations.",
  },
  "integrations.action.add": { mn: "Нэмэх", en: "Add" },
  "integrations.message.configured_count": { mn: "{count} тохируулсан", en: "{count} set up" },
  "integrations.message.oauth_needs": {
    mn: "Платформд {client}-ийн OAuth client (Client ID, Client Secret) тохируулаагүй байна. Платформын админ Админ консол → Тохиргоо → Холболтууд хэсэгт оруулмагц идэвхжинэ.",
    en: "The platform has no {client} OAuth client (Client ID, Client Secret) yet. It turns on once the platform's administrator enters it under Admin console → Settings → Integrations.",
  },
  "integrations.action.open_console": { mn: "Админ консол нээх", en: "Open the admin console" },
  "integrations.message.encryption_missing": {
    mn: "INTEGRATION_ENCRYPTION_KEY тохируулаагүй тул нууц түлхүүр, бүртгэлийн холболтыг хадгалах боломжгүй байна.",
    en: "INTEGRATION_ENCRYPTION_KEY is not set, so secrets and account connections cannot be stored.",
  },
  // Meet links are issued by Calendar, not by a Meet API of its own. An
  // administrator who does not know that will look for the wrong permission.
  "integrations.message.meet_via_calendar": {
    mn: "Google Meet холбоосыг Календарийн арга хэрэглэн үүсгэдэг тул холболт нь календарийн зөвшөөрөл шаардана.",
    en: "A Meet link is issued through Calendar, so this connector asks for calendar access.",
  },
  "integrations.message.connect_after_save": {
    mn: "Хадгалсны дараа “Холбох” дарж бүртгэлээ зөвшөөрнө үү.",
    en: "After saving, use Connect to authorise the account.",
  },
  "integrations.message.confirm_delete": { mn: "«{name}» интеграцыг устгах уу?", en: "Delete the “{name}” integration?" },
  "integrations.message.load_failed": { mn: "Интеграцуудыг ачаалж чадсангүй", en: "Failed to load integrations" },
  "integrations.message.connect_failed": { mn: "Бүртгэлийг холбож чадсангүй", en: "Could not connect the account" },
  "integrations.message.disconnect_failed": { mn: "Бүртгэлийг салгаж чадсангүй", en: "Could not disconnect the account" },
  "integrations.message.delete_failed": { mn: "Интеграцыг устгаж чадсангүй", en: "Failed to delete the integration" },
  // The improved design (Интеграц ба Webhook (сайжруулсан)).
  "integrations.view.eyebrow": { mn: "Тохиргоо · Интеграц", en: "Settings · Integrations" },
  "integrations.view.registered_title": { mn: "Бүртгэсэн интеграц", en: "Registered integrations" },
  "integrations.message.encryption_title": { mn: "Нууцлалын түлхүүр тохируулаагүй байна", en: "The encryption key is not set" },
  "integrations.message.encryption_body": {
    mn: "{key} алга тул нууц түлхүүр болон бүртгэлийн холболт (OAuth) хадгалагдахгүй. Серверийн тохиргоонд нэмсний дараа идэвхжинэ.",
    en: "Without {key}, signing secrets and connected accounts (OAuth) cannot be stored. It takes effect once it is added to the server's configuration.",
  },
  "integrations.stat.connected": { mn: "Холбогдсон", en: "Connected" },
  "integrations.stat.ready": { mn: "Холбоход бэлэн", en: "Ready to connect" },
  "integrations.stat.unconfigured": { mn: "Платформд тохируулаагүй", en: "Not set up on the platform" },
  "integrations.filter.all": { mn: "Бүгд", en: "All" },
  "integrations.filter.api": { mn: "API ба Webhook", en: "API and webhooks" },
  "integrations.filter.files": { mn: "Файл ба уулзалт", en: "Files and meetings" },
  "integrations.message.platform_note": {
    mn: "«Тохируулаагүй» үйлчилгээг {who} нэг удаа тохируулна. Тохируулмагц энд идэвхжинэ.",
    en: "A service marked “not set up” is configured once by {who}; it is active here as soon as it is.",
  },
  "integrations.message.platform_admin": { mn: "платформын админ", en: "the platform administrator" },
  "integrations.state.unconfigured": { mn: "Тохируулаагүй", en: "Not set up" },
  "integrations.action.console": { mn: "Консол →", en: "Console →" },
  "integrations.action.console_long": { mn: "Админ консол →", en: "Admin console →" },
  "integrations.action.add_arrow": { mn: "Нэмэх →", en: "Add →" },
  "integrations.action.add_first": { mn: "Эхний интеграцаа нэмэх", en: "Add your first integration" },
  "integrations.message.empty_hint": {
    mn: "Webhook-оор үйл явдлыг өөрийн системд хүлээн авах, эсвэл гарын үсэг зурсан баримтыг Drive, Dropbox руу автоматаар хадгалах.",
    en: "Receive events in your own system by webhook, or file signed documents to Drive or Dropbox automatically.",
  },
  "integrations.desc.webhook": {
    mn: "Үйл явдлыг таны URL руу илгээнэ, HMAC гарын үсэгтэй.",
    en: "Sends events to your URL, signed with HMAC.",
  },
  "integrations.desc.government": {
    mn: "Төрийн мэдээллийн системүүдтэй холбох гарц.",
    en: "The gateway to the state information systems.",
  },
  "integrations.desc.payment": { mn: "Төлбөрийн үйлчилгээ үзүүлэгчтэй холбогдоно.", en: "Connects to a payment provider." },
  "integrations.desc.custom_rest": { mn: "Өөрийн дурын REST API руу холбогч.", en: "A connector to any REST API of your own." },
  "integrations.desc.google_drive": {
    mn: "Гарын үсэг зурсан баримтыг сонгосон хавтас руу автоматаар хадгална.",
    en: "Files signed documents to a chosen folder automatically.",
  },
  "integrations.desc.dropbox": {
    mn: "Гарын үсэг зурсан баримтыг Dropbox-ын зам руу хадгална.",
    en: "Files signed documents to a Dropbox path.",
  },
  "integrations.desc.google_meet": { mn: "Календарийн аргаар Meet холбоос үүсгэнэ.", en: "Creates Meet links through the calendar." },
  "integrations.desc.tokenhub": {
    mn: "Qwen, Wan зэрэг AI загварыг нэг түлхүүрээр, токеноор ₮-өөр төлж ашиглана.",
    en: "Qwen, Wan and other AI models with one key, paid per token in ₮.",
  },
  "integrations.tokenhub.balance": { mn: "Үлдэгдэл {amount}", en: "Balance {amount}" },
  "integrations.tokenhub.workspace": { mn: "{name} төлнө", en: "{name} pays" },
  "integrations.tokenhub.month": { mn: "Энэ сар {amount} · {n} хүсэлт", en: "This month {amount} · {n} requests" },
  "storage.title": { mn: "Файлын сан", en: "Storage" },
  "storage.subtitle": {
    mn: "Холбогдсон Google Drive-ийн файлууд — нээх, татах, шинээр хадгалах.",
    en: "The files in your connected Google Drives — open, download, save new ones.",
  },
  "storage.empty": { mn: "Холбогдсон Google Drive алга", en: "No Google Drive connected" },
  "storage.connect": { mn: "«Холболт»-оос Google Drive холбох", en: "Connect a Google Drive in «Connections»" },
  "apiwebhook.title": { mn: "API ба Webhook", en: "API and webhooks" },
  "apiwebhook.subtitle": {
    mn: "Бусад системээс API-аар хандах түлхүүр, үйл явдлыг хүлээн авах хаяг",
    en: "Keys for other systems to call the API, and where events are delivered",
  },
  "apiwebhook.failed": { mn: "Хадгалж чадсангүй", en: "Could not save" },
  "apiwebhook.keys.title": { mn: "API түлхүүр", en: "API keys" },
  "apiwebhook.keys.create": { mn: "Түлхүүр үүсгэх", en: "Create key" },
  "apiwebhook.keys.name": { mn: "Түлхүүрийн нэр", en: "Key name" },
  "apiwebhook.keys.make": { mn: "Үүсгэх", en: "Create" },
  "apiwebhook.keys.secret_once": {
    mn: "Нууц түлхүүрийг одоо хуулж ав — дахин харагдахгүй",
    en: "Copy the secret now — it will not be shown again",
  },
  "apiwebhook.keys.none": { mn: "Түлхүүр алга.", en: "No keys yet." },
  "apiwebhook.keys.unavailable": { mn: "Энэ серверт API түлхүүр үүсгэх боломжгүй.", en: "This server cannot issue API keys." },
  "apiwebhook.keys.created": { mn: "Үүсгэсэн {date}", en: "Created {date}" },
  "apiwebhook.keys.unused": { mn: "Ашиглаагүй", en: "Never used" },
  "apiwebhook.keys.revoke": { mn: "Цуцлах", en: "Revoke" },
  "apiwebhook.webhook.hint": {
    mn: "Үйл явдал бүрийг энэ URL руу POST-оор илгээнэ. Хоосолбол webhook устна.",
    en: "Every event is POSTed to this URL. Empty it to remove the webhook.",
  },
  "apiwebhook.webhook.saved": { mn: "Webhook хадгаллаа", en: "Webhook saved" },
  "apiwebhook.save": { mn: "Хадгалах", en: "Save" },
  "apiwebhook.copy": { mn: "Хуулах", en: "Copy" },
  "apiwebhook.close": { mn: "Хаах", en: "Close" },
} as const;
