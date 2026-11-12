-- Иргэншил e-ID-ээс: e-ID иргэншлийг ISO 3166-1 alpha-3 кодоор (жишээ нь `MNG`) өгнө. Нэрийг нь харуулахын тулд
-- улсын кодын сан энд хадгалагдана (`registry.countries`, Unicode CLDR 45-ийн монгол, англи нэрээр). Профайлын
-- «Иргэншил» (`person.nationality`) e-ID-ийн талбар болно — гараар бөглөхгүй, засахгүй; `profile_of` кодыг нэрээр нь
-- буцаана (танигдаагүй код бол кодоороо). Өмнө нь гараар бичсэн утга устгагдана.

-- +goose Up
CREATE TABLE registry.countries (
    code    CHAR(3)      PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$'),
    alpha2  CHAR(2)      NOT NULL UNIQUE CHECK (alpha2 ~ '^[A-Z]{2}$'),
    name_mn VARCHAR(128) NOT NULL,
    name_en VARCHAR(128) NOT NULL
);
INSERT INTO registry.countries (code, alpha2, name_mn, name_en) VALUES
('ABW', 'AW', 'Аруба', 'Aruba'),
('AFG', 'AF', 'Афганистан', 'Afghanistan'),
('AGO', 'AO', 'Ангол', 'Angola'),
('AIA', 'AI', 'Ангилья', 'Anguilla'),
('ALA', 'AX', 'Аландын арлууд', 'Åland Islands'),
('ALB', 'AL', 'Албани', 'Albania'),
('AND', 'AD', 'Андорра', 'Andorra'),
('ARE', 'AE', 'Арабын Нэгдсэн Эмирт Улс', 'United Arab Emirates'),
('ARG', 'AR', 'Аргентин', 'Argentina'),
('ARM', 'AM', 'Армени', 'Armenia'),
('ASC', 'AC', 'Асенсион арал', 'Ascension Island'),
('ASM', 'AS', 'Америкийн Самоа', 'American Samoa'),
('ATA', 'AQ', 'Антарктид', 'Antarctica'),
('ATF', 'TF', 'Францын өмнөд газар нутаг', 'French Southern Territories'),
('ATG', 'AG', 'Антигуа ба Барбуда', 'Antigua & Barbuda'),
('AUS', 'AU', 'Австрали', 'Australia'),
('AUT', 'AT', 'Австри', 'Austria'),
('AZE', 'AZ', 'Азербайжан', 'Azerbaijan'),
('BDI', 'BI', 'Бурунди', 'Burundi'),
('BEL', 'BE', 'Бельги', 'Belgium'),
('BEN', 'BJ', 'Бенин', 'Benin'),
('BES', 'BQ', 'Карибын Нидерланд', 'Caribbean Netherlands'),
('BFA', 'BF', 'Буркина Фасо', 'Burkina Faso'),
('BGD', 'BD', 'Бангладеш', 'Bangladesh'),
('BGR', 'BG', 'Болгар', 'Bulgaria'),
('BHR', 'BH', 'Бахрейн', 'Bahrain'),
('BHS', 'BS', 'Багамын арлууд', 'Bahamas'),
('BIH', 'BA', 'Босни-Герцеговин', 'Bosnia & Herzegovina'),
('BLM', 'BL', 'Сент-Бартельми', 'St. Barthélemy'),
('BLR', 'BY', 'Беларусь', 'Belarus'),
('BLZ', 'BZ', 'Белизе', 'Belize'),
('BMU', 'BM', 'Бермуда', 'Bermuda'),
('BOL', 'BO', 'Боливи', 'Bolivia'),
('BRA', 'BR', 'Бразил', 'Brazil'),
('BRB', 'BB', 'Барбадос', 'Barbados'),
('BRN', 'BN', 'Бруней', 'Brunei'),
('BTN', 'BT', 'Бутан', 'Bhutan'),
('BVT', 'BV', 'Буве арал', 'Bouvet Island'),
('BWA', 'BW', 'Ботсван', 'Botswana'),
('CAF', 'CF', 'Төв Африкийн Бүгд Найрамдах Улс', 'Central African Republic'),
('CAN', 'CA', 'Канад', 'Canada'),
('CCK', 'CC', 'Кокос (Кийлинг) арлууд', 'Cocos (Keeling) Islands'),
('CHE', 'CH', 'Швейцарь', 'Switzerland'),
('CHL', 'CL', 'Чили', 'Chile'),
('CHN', 'CN', 'Хятад', 'China'),
('CIV', 'CI', 'Кот-д’Ивуар', 'Côte d’Ivoire'),
('CMR', 'CM', 'Камерун', 'Cameroon'),
('COD', 'CD', 'Конго-Киншаса', 'Congo - Kinshasa'),
('COG', 'CG', 'Конго-Браззавиль', 'Congo - Brazzaville'),
('COK', 'CK', 'Күүкийн арлууд', 'Cook Islands'),
('COL', 'CO', 'Колумби', 'Colombia'),
('COM', 'KM', 'Коморын арлууд', 'Comoros'),
('CPT', 'CP', 'Клиппертон арал', 'Clipperton Island'),
('CPV', 'CV', 'Кабо-Верде', 'Cape Verde'),
('CRI', 'CR', 'Коста-Рика', 'Costa Rica'),
('CUB', 'CU', 'Куба', 'Cuba'),
('CUW', 'CW', 'Кюрасао', 'Curaçao'),
('CXR', 'CX', 'Зул сарын арал', 'Christmas Island'),
('CYM', 'KY', 'Кайманы арлууд', 'Cayman Islands'),
('CYP', 'CY', 'Кипр', 'Cyprus'),
('CZE', 'CZ', 'Чех', 'Czechia'),
('DEU', 'DE', 'Герман', 'Germany'),
('DGA', 'DG', 'Диего Гарсиа', 'Diego Garcia'),
('DJI', 'DJ', 'Джибути', 'Djibouti'),
('DMA', 'DM', 'Доминика', 'Dominica'),
('DNK', 'DK', 'Дани', 'Denmark'),
('DOM', 'DO', 'Бүгд Найрамдах Доминикан Улс', 'Dominican Republic'),
('DZA', 'DZ', 'Алжир', 'Algeria'),
('ECU', 'EC', 'Эквадор', 'Ecuador'),
('EGY', 'EG', 'Египет', 'Egypt'),
('ERI', 'ER', 'Эритрей', 'Eritrea'),
('ESH', 'EH', 'Баруун Сахар', 'Western Sahara'),
('ESP', 'ES', 'Испани', 'Spain'),
('EST', 'EE', 'Эстони', 'Estonia'),
('ETH', 'ET', 'Этиоп', 'Ethiopia'),
('FIN', 'FI', 'Финлянд', 'Finland'),
('FJI', 'FJ', 'Фижи', 'Fiji'),
('FLK', 'FK', 'Фолклендийн арлууд', 'Falkland Islands'),
('FRA', 'FR', 'Франц', 'France'),
('FRO', 'FO', 'Фарерын арлууд', 'Faroe Islands'),
('FSM', 'FM', 'Микронези', 'Micronesia'),
('GAB', 'GA', 'Габон', 'Gabon'),
('GBR', 'GB', 'Их Британи', 'United Kingdom'),
('GEO', 'GE', 'Гүрж', 'Georgia'),
('GGY', 'GG', 'Гернси', 'Guernsey'),
('GHA', 'GH', 'Гана', 'Ghana'),
('GIB', 'GI', 'Гибралтар', 'Gibraltar'),
('GIN', 'GN', 'Гвиней', 'Guinea'),
('GLP', 'GP', 'Гваделуп', 'Guadeloupe'),
('GMB', 'GM', 'Гамби', 'Gambia'),
('GNB', 'GW', 'Гвиней-Бисау', 'Guinea-Bissau'),
('GNQ', 'GQ', 'Экваторын Гвиней', 'Equatorial Guinea'),
('GRC', 'GR', 'Грек', 'Greece'),
('GRD', 'GD', 'Гренада', 'Grenada'),
('GRL', 'GL', 'Гренланд', 'Greenland'),
('GTM', 'GT', 'Гватемал', 'Guatemala'),
('GUF', 'GF', 'Францын Гвиана', 'French Guiana'),
('GUM', 'GU', 'Гуам', 'Guam'),
('GUY', 'GY', 'Гайана', 'Guyana'),
('HKG', 'HK', 'БНХАУ-ын Тусгай захиргааны бүс Хонг Конг', 'Hong Kong SAR China'),
('HMD', 'HM', 'Херд ба Макдональдийн арлууд', 'Heard & McDonald Islands'),
('HND', 'HN', 'Гондурас', 'Honduras'),
('HRV', 'HR', 'Хорват', 'Croatia'),
('HTI', 'HT', 'Гаити', 'Haiti'),
('HUN', 'HU', 'Унгар', 'Hungary'),
('IDN', 'ID', 'Индонез', 'Indonesia'),
('IMN', 'IM', 'Мэн Арал', 'Isle of Man'),
('IND', 'IN', 'Энэтхэг', 'India'),
('IOT', 'IO', 'Британийн харьяа Энэтхэгийн далай дахь нутаг дэвсгэр', 'British Indian Ocean Territory'),
('IRL', 'IE', 'Ирланд', 'Ireland'),
('IRN', 'IR', 'Иран', 'Iran'),
('IRQ', 'IQ', 'Ирак', 'Iraq'),
('ISL', 'IS', 'Исланд', 'Iceland'),
('ISR', 'IL', 'Израиль', 'Israel'),
('ITA', 'IT', 'Итали', 'Italy'),
('JAM', 'JM', 'Ямайка', 'Jamaica'),
('JEY', 'JE', 'Жерси', 'Jersey'),
('JOR', 'JO', 'Йордан', 'Jordan'),
('JPN', 'JP', 'Япон', 'Japan'),
('KAZ', 'KZ', 'Казахстан', 'Kazakhstan'),
('KEN', 'KE', 'Кени', 'Kenya'),
('KGZ', 'KG', 'Кыргызстан', 'Kyrgyzstan'),
('KHM', 'KH', 'Камбож', 'Cambodia'),
('KIR', 'KI', 'Кирибати', 'Kiribati'),
('KNA', 'KN', 'Сент-Киттс ба Невис', 'St. Kitts & Nevis'),
('KOR', 'KR', 'Өмнөд Солонгос', 'South Korea'),
('KWT', 'KW', 'Кувейт', 'Kuwait'),
('LAO', 'LA', 'Лаос', 'Laos'),
('LBN', 'LB', 'Ливан', 'Lebanon'),
('LBR', 'LR', 'Либери', 'Liberia'),
('LBY', 'LY', 'Ливи', 'Libya'),
('LCA', 'LC', 'Сент Люсиа', 'St. Lucia'),
('LIE', 'LI', 'Лихтенштейн', 'Liechtenstein'),
('LKA', 'LK', 'Шри-Ланка', 'Sri Lanka'),
('LSO', 'LS', 'Лесото', 'Lesotho'),
('LTU', 'LT', 'Литва', 'Lithuania'),
('LUX', 'LU', 'Люксембург', 'Luxembourg'),
('LVA', 'LV', 'Латви', 'Latvia'),
('MAC', 'MO', 'БНХАУ-ын Тусгай захиргааны бүс Макао', 'Macao SAR China'),
('MAF', 'MF', 'Сент-Мартин', 'St. Martin'),
('MAR', 'MA', 'Морокко', 'Morocco'),
('MCO', 'MC', 'Монако', 'Monaco'),
('MDA', 'MD', 'Молдова', 'Moldova'),
('MDG', 'MG', 'Мадагаскар', 'Madagascar'),
('MDV', 'MV', 'Мальдив', 'Maldives'),
('MEX', 'MX', 'Мексик', 'Mexico'),
('MHL', 'MH', 'Маршаллын арлууд', 'Marshall Islands'),
('MKD', 'MK', 'Хойд Македон', 'North Macedonia'),
('MLI', 'ML', 'Мали', 'Mali'),
('MLT', 'MT', 'Мальта', 'Malta'),
('MMR', 'MM', 'Мьянмар', 'Myanmar (Burma)'),
('MNE', 'ME', 'Монтенегро', 'Montenegro'),
('MNG', 'MN', 'Монгол', 'Mongolia'),
('MNP', 'MP', 'Хойд Марианы арлууд', 'Northern Mariana Islands'),
('MOZ', 'MZ', 'Мозамбик', 'Mozambique'),
('MRT', 'MR', 'Мавритани', 'Mauritania'),
('MSR', 'MS', 'Монтсеррат', 'Montserrat'),
('MTQ', 'MQ', 'Мартиник', 'Martinique'),
('MUS', 'MU', 'Маврикий', 'Mauritius'),
('MWI', 'MW', 'Малави', 'Malawi'),
('MYS', 'MY', 'Малайз', 'Malaysia'),
('MYT', 'YT', 'Майотта', 'Mayotte'),
('NAM', 'NA', 'Намиби', 'Namibia'),
('NCL', 'NC', 'Шинэ Каледони', 'New Caledonia'),
('NER', 'NE', 'Нигер', 'Niger'),
('NFK', 'NF', 'Норфолк арал', 'Norfolk Island'),
('NGA', 'NG', 'Нигери', 'Nigeria'),
('NIC', 'NI', 'Никарагуа', 'Nicaragua'),
('NIU', 'NU', 'Ниуэ', 'Niue'),
('NLD', 'NL', 'Нидерланд', 'Netherlands'),
('NOR', 'NO', 'Норвеги', 'Norway'),
('NPL', 'NP', 'Балба', 'Nepal'),
('NRU', 'NR', 'Науру', 'Nauru'),
('NZL', 'NZ', 'Шинэ Зеланд', 'New Zealand'),
('OMN', 'OM', 'Оман', 'Oman'),
('PAK', 'PK', 'Пакистан', 'Pakistan'),
('PAN', 'PA', 'Панам', 'Panama'),
('PCN', 'PN', 'Питкэрн арлууд', 'Pitcairn Islands'),
('PER', 'PE', 'Перу', 'Peru'),
('PHL', 'PH', 'Филиппин', 'Philippines'),
('PLW', 'PW', 'Палау', 'Palau'),
('PNG', 'PG', 'Папуа Шинэ Гвиней', 'Papua New Guinea'),
('POL', 'PL', 'Польш', 'Poland'),
('PRI', 'PR', 'Пуэрто-Рико', 'Puerto Rico'),
('PRK', 'KP', 'Хойд Солонгос', 'North Korea'),
('PRT', 'PT', 'Португал', 'Portugal'),
('PRY', 'PY', 'Парагвай', 'Paraguay'),
('PSE', 'PS', 'Палестины нутаг дэвсгэр', 'Palestinian Territories'),
('PYF', 'PF', 'Францын Полинез', 'French Polynesia'),
('QAT', 'QA', 'Катар', 'Qatar'),
('QOO', 'QO', 'Номхон далайг тойрсон улс орнууд', 'Outlying Oceania'),
('QUU', 'EU', 'Европын Холбоо', 'European Union'),
('REU', 'RE', 'Реюнион', 'Réunion'),
('ROU', 'RO', 'Румын', 'Romania'),
('RUS', 'RU', 'Орос', 'Russia'),
('RWA', 'RW', 'Руанда', 'Rwanda'),
('SAU', 'SA', 'Саудын Араб', 'Saudi Arabia'),
('SDN', 'SD', 'Судан', 'Sudan'),
('SEN', 'SN', 'Сенегал', 'Senegal'),
('SGP', 'SG', 'Сингапур', 'Singapore'),
('SGS', 'GS', 'Өмнөд Жоржиа ба Өмнөд Сэндвичийн арлууд', 'South Georgia & South Sandwich Islands'),
('SHN', 'SH', 'Сент Хелена', 'St. Helena'),
('SJM', 'SJ', 'Свалбард ба Ян Майен', 'Svalbard & Jan Mayen'),
('SLB', 'SB', 'Соломоны арлууд', 'Solomon Islands'),
('SLE', 'SL', 'Сьерра-Леоне', 'Sierra Leone'),
('SLV', 'SV', 'Эль Сальвадор', 'El Salvador'),
('SMR', 'SM', 'Сан-Марино', 'San Marino'),
('SOM', 'SO', 'Сомали', 'Somalia'),
('SPM', 'PM', 'Сент-Пьер ба Микело', 'St. Pierre & Miquelon'),
('SRB', 'RS', 'Серби', 'Serbia'),
('SSD', 'SS', 'Өмнөд Судан', 'South Sudan'),
('STP', 'ST', 'Сан-Томе ба Принсипи', 'São Tomé & Príncipe'),
('SUR', 'SR', 'Суринам', 'Suriname'),
('SVK', 'SK', 'Словак', 'Slovakia'),
('SVN', 'SI', 'Словени', 'Slovenia'),
('SWE', 'SE', 'Швед', 'Sweden'),
('SWZ', 'SZ', 'Эсватини', 'Eswatini'),
('SXM', 'SX', 'Синт Мартен', 'Sint Maarten'),
('SYC', 'SC', 'Сейшелийн арлууд', 'Seychelles'),
('SYR', 'SY', 'Сири', 'Syria'),
('TAA', 'TA', 'Тристан да Кунъя', 'Tristan da Cunha'),
('TCA', 'TC', 'Турк ба Кайкосын Арлууд', 'Turks & Caicos Islands'),
('TCD', 'TD', 'Чад', 'Chad'),
('TGO', 'TG', 'Того', 'Togo'),
('THA', 'TH', 'Тайланд', 'Thailand'),
('TJK', 'TJ', 'Тажикистан', 'Tajikistan'),
('TKL', 'TK', 'Токелау', 'Tokelau'),
('TKM', 'TM', 'Туркменистан', 'Turkmenistan'),
('TLS', 'TL', 'Тимор-Лесте', 'Timor-Leste'),
('TON', 'TO', 'Тонга', 'Tonga'),
('TTO', 'TT', 'Тринидад ба Тобаго', 'Trinidad & Tobago'),
('TUN', 'TN', 'Тунис', 'Tunisia'),
('TUR', 'TR', 'Турк', 'Türkiye'),
('TUV', 'TV', 'Тувалу', 'Tuvalu'),
('TWN', 'TW', 'Тайвань', 'Taiwan'),
('TZA', 'TZ', 'Танзани', 'Tanzania'),
('UGA', 'UG', 'Уганда', 'Uganda'),
('UKR', 'UA', 'Украин', 'Ukraine'),
('UMI', 'UM', 'Америкийн Нэгдсэн Улсын бага арлууд', 'U.S. Outlying Islands'),
('URY', 'UY', 'Уругвай', 'Uruguay'),
('USA', 'US', 'Америкийн Нэгдсэн Улс', 'United States'),
('UZB', 'UZ', 'Узбекистан', 'Uzbekistan'),
('VAT', 'VA', 'Ватикан хот улс', 'Vatican City'),
('VCT', 'VC', 'Сент-Винсент ба Гренадин', 'St. Vincent & Grenadines'),
('VEN', 'VE', 'Венесуэл', 'Venezuela'),
('VGB', 'VG', 'Британийн Виржиний арлууд', 'British Virgin Islands'),
('VIR', 'VI', 'АНУ-ын Виржиний арлууд', 'U.S. Virgin Islands'),
('VNM', 'VN', 'Вьетнам', 'Vietnam'),
('VUT', 'VU', 'Вануату', 'Vanuatu'),
('WLF', 'WF', 'Уоллис ба Футуна', 'Wallis & Futuna'),
('WSM', 'WS', 'Самоа', 'Samoa'),
('XAA', 'XA', 'хуурмаг аялга', 'Pseudo-Accents'),
('XBB', 'XB', 'хуурмаг хоёр чиглэлт', 'Pseudo-Bidi'),
('XKK', 'XK', 'Косово', 'Kosovo'),
('YEM', 'YE', 'Йемен', 'Yemen'),
('ZAF', 'ZA', 'Өмнөд Африк', 'South Africa'),
('ZMB', 'ZM', 'Замби', 'Zambia'),
('ZWE', 'ZW', 'Зимбабве', 'Zimbabwe'),
('ZZZ', 'ZZ', 'Тодорхойгүй бүс', 'Unknown Region');
GRANT SELECT ON registry.countries TO gerege_nexus_api, gerege_nexus_tenant;

UPDATE registry.profile_fields SET source = 'eid' WHERE code = 'person.nationality';
DELETE FROM workspace.profile_values WHERE code = 'person.nationality';

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.profile_of(p_tenant uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH t AS (SELECT * FROM registry.tenants WHERE id = p_tenant),
    org AS (SELECT tp.* FROM t JOIN workspace.tenant_profiles tp ON tp.tenant_id = t.id WHERE t.kind = 'organisation'),
    u AS (SELECT u.* FROM t JOIN registry.users u ON u.id = t.owner_user_id WHERE t.kind = 'personal'),
    e AS (SELECT e.* FROM u JOIN registry.user_eid_identities e ON e.user_id = u.id ORDER BY e.linked_at DESC LIMIT 1),
    v (code, value, verified, source) AS (
        SELECT 'org.name', t.name::text, false, 'org_profile' FROM t WHERE t.kind = 'organisation'
        -- Founded through e-ID (person/found.go): the state register named the founder its director and
        -- gave the legal name and the register, so both are vouched for — as a person's e-ID fields are.
        UNION ALL SELECT 'org.legal_name', org.legal_name::text, t.founded_by IS NOT NULL AND NOT t.sandbox, 'eid' FROM org, t
        UNION ALL SELECT 'org.registration_number', org.registration_number::text, t.founded_by IS NOT NULL AND NOT t.sandbox, 'eid' FROM org, t
        UNION ALL SELECT 'org.signatories',
                         (SELECT string_agg(DISTINCT btrim(coalesce(i.claims->>'last_name', i.surname, '') || ' '
                                                           || coalesce(i.claims->>'first_name', i.given_name, ''))
                                                     || ' — ' || coalesce(NULLIF(r.role_label, ''), r.role), E'\n')
                            FROM registry.eid_representations r
                            JOIN LATERAL (SELECT * FROM registry.user_eid_identities x WHERE x.user_id = r.user_id
                                           ORDER BY x.linked_at DESC LIMIT 1) i ON true
                           WHERE r.register = btrim(org.registration_number) AND org.registration_number <> ''
                             AND (r.valid_from IS NULL OR r.valid_from <= now()) AND (r.valid_to IS NULL OR r.valid_to >= now())),
                         true, 'eid' FROM org
        UNION ALL SELECT 'org.tax_number', org.tax_number::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.province', org.province::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.district', org.district::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.khoroo', org.khoroo::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.line', org.address_line::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.postal_code', org.postal_code::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.admin_code', org.admin_unit_code::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.phone', org.phone::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.email', org.email::text,
                         EXISTS (SELECT 1 FROM workspace.email_verifications ev
                                  WHERE ev.tenant_id = org.tenant_id AND lower(ev.email) = lower(org.email) AND ev.status = 'VERIFIED'),
                         'org_profile' FROM org
        UNION ALL SELECT 'org.website', org.website::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.logo_url', org.logo_url::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'person.surname', coalesce(e.claims->>'last_name', e.surname)::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.given_name', coalesce(e.claims->>'first_name', e.given_name)::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.family_name', (e.claims->>'family_name')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.name_latin',
                         btrim(coalesce(e.claims->>'first_name_en', '') || ' ' || coalesce(e.claims->>'last_name_en', '')), true, 'eid' FROM e
        UNION ALL SELECT 'person.reg_number', e.reg_number::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.birth_date', (e.claims->>'birth_date')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.gender', CASE e.claims->>'gender' WHEN 'M' THEN 'Эрэгтэй' WHEN 'F' THEN 'Эмэгтэй' WHEN 'X' THEN 'Бусад' ELSE e.claims->>'gender' END, true, 'eid' FROM e
        UNION ALL SELECT 'person.civil_id', e.civil_id::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.ge_id', NULLIF(e.claims->>'ge_id', '0'), true, 'eid' FROM e
        UNION ALL SELECT 'person.eid_certificate', (e.claims->>'certificate_serial')::text, true, 'eid' FROM e
        -- Citizenship from e-ID (ISO 3166-1 alpha-3), by its name; an unknown code as it came.
        UNION ALL SELECT 'person.nationality',
                         coalesce((SELECT c.name_mn FROM registry.countries c WHERE c.code = upper(btrim(e.claims->>'nationality'))),
                                  NULLIF(btrim(e.claims->>'nationality'), '')),
                         true, 'eid' FROM e
        UNION ALL SELECT 'person.phone', coalesce(NULLIF(u.phone, ''), e.claims->>'phone')::text,
                         u.phone_verified_at IS NOT NULL OR (u.phone = '' AND coalesce(e.claims->>'phone', '') <> ''), 'account'
                    FROM u LEFT JOIN e ON true
        UNION ALL SELECT 'person.email', u.email::text,
                         EXISTS (SELECT 1 FROM workspace.email_verifications ev
                                  WHERE ev.user_id = u.id AND lower(ev.email) = lower(u.email) AND ev.status = 'VERIFIED'),
                         'account'
                    FROM u WHERE u.email NOT ILIKE '%@identity.invalid' AND u.email NOT ILIKE '%@gemail.com'
        -- Kept here; e-ID's when the field is (the director, filled only by set_director_from_eid).
        UNION ALL SELECT pv.code::text, pv.value::text, coalesce(f.source = 'eid', false), coalesce(f.source, 'self')::text
                    FROM workspace.profile_values pv LEFT JOIN registry.profile_fields f ON f.code = pv.code
                   WHERE pv.tenant_id = p_tenant AND pv.entry = 1 AND pv.code <> 'person.nationality'
    )
    SELECT v.code, v.value, v.verified, v.source FROM v WHERE coalesce(btrim(v.value), '') <> ''
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.profile_of(p_tenant uuid)
    RETURNS TABLE (code text, value text, verified boolean, source text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    WITH t AS (SELECT * FROM registry.tenants WHERE id = p_tenant),
    org AS (SELECT tp.* FROM t JOIN workspace.tenant_profiles tp ON tp.tenant_id = t.id WHERE t.kind = 'organisation'),
    u AS (SELECT u.* FROM t JOIN registry.users u ON u.id = t.owner_user_id WHERE t.kind = 'personal'),
    e AS (SELECT e.* FROM u JOIN registry.user_eid_identities e ON e.user_id = u.id ORDER BY e.linked_at DESC LIMIT 1),
    v (code, value, verified, source) AS (
        SELECT 'org.name', t.name::text, false, 'org_profile' FROM t WHERE t.kind = 'organisation'
        -- Founded through e-ID (person/found.go): the state register named the founder its director and
        -- gave the legal name and the register, so both are vouched for — as a person's e-ID fields are.
        UNION ALL SELECT 'org.legal_name', org.legal_name::text, t.founded_by IS NOT NULL AND NOT t.sandbox, 'eid' FROM org, t
        UNION ALL SELECT 'org.registration_number', org.registration_number::text, t.founded_by IS NOT NULL AND NOT t.sandbox, 'eid' FROM org, t
        UNION ALL SELECT 'org.signatories',
                         (SELECT string_agg(DISTINCT btrim(coalesce(i.claims->>'last_name', i.surname, '') || ' '
                                                           || coalesce(i.claims->>'first_name', i.given_name, ''))
                                                     || ' — ' || coalesce(NULLIF(r.role_label, ''), r.role), E'\n')
                            FROM registry.eid_representations r
                            JOIN LATERAL (SELECT * FROM registry.user_eid_identities x WHERE x.user_id = r.user_id
                                           ORDER BY x.linked_at DESC LIMIT 1) i ON true
                           WHERE r.register = btrim(org.registration_number) AND org.registration_number <> ''
                             AND (r.valid_from IS NULL OR r.valid_from <= now()) AND (r.valid_to IS NULL OR r.valid_to >= now())),
                         true, 'eid' FROM org
        UNION ALL SELECT 'org.tax_number', org.tax_number::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.province', org.province::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.district', org.district::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.khoroo', org.khoroo::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.line', org.address_line::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.postal_code', org.postal_code::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.address.admin_code', org.admin_unit_code::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.phone', org.phone::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.email', org.email::text,
                         EXISTS (SELECT 1 FROM workspace.email_verifications ev
                                  WHERE ev.tenant_id = org.tenant_id AND lower(ev.email) = lower(org.email) AND ev.status = 'VERIFIED'),
                         'org_profile' FROM org
        UNION ALL SELECT 'org.website', org.website::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'org.logo_url', org.logo_url::text, false, 'org_profile' FROM org
        UNION ALL SELECT 'person.surname', coalesce(e.claims->>'last_name', e.surname)::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.given_name', coalesce(e.claims->>'first_name', e.given_name)::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.family_name', (e.claims->>'family_name')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.name_latin',
                         btrim(coalesce(e.claims->>'first_name_en', '') || ' ' || coalesce(e.claims->>'last_name_en', '')), true, 'eid' FROM e
        UNION ALL SELECT 'person.reg_number', e.reg_number::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.birth_date', (e.claims->>'birth_date')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.gender', CASE e.claims->>'gender' WHEN 'M' THEN 'Эрэгтэй' WHEN 'F' THEN 'Эмэгтэй' WHEN 'X' THEN 'Бусад' ELSE e.claims->>'gender' END, true, 'eid' FROM e
        UNION ALL SELECT 'person.civil_id', e.civil_id::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.ge_id', NULLIF(e.claims->>'ge_id', '0'), true, 'eid' FROM e
        UNION ALL SELECT 'person.eid_certificate', (e.claims->>'certificate_serial')::text, true, 'eid' FROM e
        UNION ALL SELECT 'person.phone', coalesce(NULLIF(u.phone, ''), e.claims->>'phone')::text,
                         u.phone_verified_at IS NOT NULL OR (u.phone = '' AND coalesce(e.claims->>'phone', '') <> ''), 'account'
                    FROM u LEFT JOIN e ON true
        UNION ALL SELECT 'person.email', u.email::text,
                         EXISTS (SELECT 1 FROM workspace.email_verifications ev
                                  WHERE ev.user_id = u.id AND lower(ev.email) = lower(u.email) AND ev.status = 'VERIFIED'),
                         'account'
                    FROM u WHERE u.email NOT ILIKE '%@identity.invalid' AND u.email NOT ILIKE '%@gemail.com'
        -- Kept here; e-ID's when the field is (the director, filled only by set_director_from_eid).
        UNION ALL SELECT pv.code::text, pv.value::text, coalesce(f.source = 'eid', false), coalesce(f.source, 'self')::text
                    FROM workspace.profile_values pv LEFT JOIN registry.profile_fields f ON f.code = pv.code
                   WHERE pv.tenant_id = p_tenant AND pv.entry = 1
    )
    SELECT v.code, v.value, v.verified, v.source FROM v WHERE coalesce(btrim(v.value), '') <> ''
$$;
-- +goose StatementEnd
UPDATE registry.profile_fields SET source = 'self' WHERE code = 'person.nationality';
DROP TABLE registry.countries;
