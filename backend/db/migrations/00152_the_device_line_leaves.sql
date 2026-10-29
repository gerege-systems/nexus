-- Төхөөрөмжийн шугам (касс, киоск, ажилтны PIN) цөмөөс бүрэн хасагдав.
--
-- internal/workspace/devices, devices/staffpin, nexus.StaffCredential болон
-- DEVICES_ENABLED хамт явсан. Ямар ч distribution эсвэл native апп тэдгээрийг
-- ашигладаггүй байсныг шалгасан. Хүснэгтүүд нь (00039, 00040, 00105) уншигчгүй
-- үлдэх тул энд хасагдана:
--
--   workspace.devices                  (staff_pin_failures, staff_pin_locked_until-тэй нь)
--   workspace.device_enrollment_codes
--   workspace.staff_pin_credentials
--   workspace.device_telemetry
--   public.resolve_device_enrollment(text), public.authenticate_device(text)
--
-- workspace.push_tokens үлдэнэ: хүний утас бүртгүүлдэг (POST /push-tokens,
-- internal/workspace/pushtokens). Түүний `device_id` багана devices руу FK-тэй
-- байсан тул хасагдана; зөвхөн төхөөрөмжид (user_id-гүй) хадгалагдсан мөрийг
-- устгаад user_id-г NOT NULL болгоно — `user_id OR device_id` CHECK-ийн оронд.
--
-- Кассан дээр PIN-ээр нээгдсэн session (`staff-pin:<device id>`, 00142) нь
-- дуусах хүртлээ амьд үлдэх байсан; тэдгээрийг хаахаар устгана. 00142-ийн
-- VARCHAR(64) өргөтгөл хор хөнөөлгүй тул хэвээр.

-- +goose Up

DELETE FROM workspace.sessions WHERE auth_method LIKE 'staff-pin%';

DELETE FROM workspace.push_tokens WHERE user_id IS NULL;
ALTER TABLE workspace.push_tokens DROP COLUMN IF EXISTS device_id;
ALTER TABLE workspace.push_tokens ALTER COLUMN user_id SET NOT NULL;

DROP FUNCTION IF EXISTS public.authenticate_device(TEXT);
DROP FUNCTION IF EXISTS public.resolve_device_enrollment(TEXT);

DROP TABLE IF EXISTS workspace.device_telemetry;
DROP TABLE IF EXISTS workspace.staff_pin_credentials;
DROP TABLE IF EXISTS workspace.device_enrollment_codes;
DROP TABLE IF EXISTS workspace.devices;

-- +goose Down

-- Хүснэгтүүдийг буцааж үүсгэхгүй (00075-ийн дүрэм): тэдгээрийг уншдаг код
-- байхгүй, хоосон хүснэгт сэргээх нь юу ч сэргээхгүй. push_tokens-ийн
-- хязгаарлалтыг л сулруулна.
ALTER TABLE workspace.push_tokens ALTER COLUMN user_id DROP NOT NULL;
