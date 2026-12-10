-- 0007_seed_demo.sql
-- =============================================================================
-- NON-PRODUCTION DEMO SEED ONLY — DO NOT APPLY TO PRODUCTION DATABASES.
-- Fictional seed data for NIAT x CDU Hyderabad (Campus A) and Fictional Campus B.
-- Deterministic UUIDs match uuid5(NAMESPACE_URL, "foundry-demo/<key>") in services/api/app/store.py.
-- =============================================================================

-- 1. Campuses
INSERT INTO public.campuses (id, name, timezone, active) VALUES
    ('569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'NIAT × CDU Hyderabad', 'Asia/Kolkata', true),
    ('17f7a4f1-1794-58c1-b433-4ef96e7cb086'::uuid, 'Fictional Campus B', 'Asia/Kolkata', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Campus locations & collection points
INSERT INTO public.locations (id, campus_id, name, aliases, is_collection_point) VALUES
    ('fe4f63ed-10bc-55ca-912d-f1fd7fe74438'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'Library', ARRAY['Central Library', 'Reading Room'], false),
    ('b3db1dd6-dbf7-5713-94e9-877de5c214d3'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'Collection Desk', ARRAY['Security Desk', 'Lost & Found Desk'], true),
    ('3e092fcb-3b81-5266-90e3-57af6adafb48'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'Cafeteria', ARRAY['Canteen', 'Food Court'], false),
    ('12c44377-221d-5759-82e8-79290e47b994'::uuid, '17f7a4f1-1794-58c1-b433-4ef96e7cb086'::uuid, 'Library', ARRAY['Campus B Library'], false),
    ('f912129c-20e0-58c1-8a38-18af38c68b9c'::uuid, '17f7a4f1-1794-58c1-8a38-18af38c68b9c'::uuid, 'Collection Desk', ARRAY['Campus B Desk'], true),
    ('d199d47e-7c86-50f4-ba4a-6a344cf93adf'::uuid, '17f7a4f1-1794-58c1-8a38-18af38c68b9c'::uuid, 'Cafeteria', ARRAY['Campus B Cafeteria'], false)
ON CONFLICT (id) DO NOTHING;

-- 3. Fictional non-production demo auth users (no passwords; RFC 2606 .invalid addresses)
INSERT INTO auth.users (
    id, instance_id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
    ('e4820012-90e0-5b14-8118-41534a737276'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'alice.demo@foundry.invalid', pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Alice (Demo)"}'::jsonb, pg_catalog.now(), pg_catalog.now()),
    ('51f5adf5-c336-515b-bc28-d96285638816'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'bob.demo@foundry.invalid', pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Bob (Demo)"}'::jsonb, pg_catalog.now(), pg_catalog.now()),
    ('25bfcbde-18c3-5939-be4e-a60558db0110'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'cara.demo@foundry.invalid', pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Cara (Demo)"}'::jsonb, pg_catalog.now(), pg_catalog.now()),
    ('901ba584-9990-57a1-86e8-425be48ae0fb'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'sam.demo@foundry.invalid', pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Staff Sam (Demo)"}'::jsonb, pg_catalog.now(), pg_catalog.now()),
    ('6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'ada.demo@foundry.invalid', pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Admin Ada (Demo)"}'::jsonb, pg_catalog.now(), pg_catalog.now())
ON CONFLICT (id) DO NOTHING;

-- 4. Fictional demo profiles
INSERT INTO public.profiles (user_id, display_name, department, year) VALUES
    ('e4820012-90e0-5b14-8118-41534a737276'::uuid, 'Alice (Demo)', 'Computer Science', '2nd Year'),
    ('51f5adf5-c336-515b-bc28-d96285638816'::uuid, 'Bob (Demo)', 'Electronics', '3rd Year'),
    ('25bfcbde-18c3-5939-be4e-a60558db0110'::uuid, 'Cara (Demo)', 'Design', '1st Year'),
    ('901ba584-9990-57a1-86e8-425be48ae0fb'::uuid, 'Staff Sam (Demo)', 'Campus Operations', NULL),
    ('6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid, 'Admin Ada (Demo)', 'Student Affairs', NULL)
ON CONFLICT (user_id) DO NOTHING;

-- 5. Fictional campus memberships (Campus A + isolated Campus B)
INSERT INTO public.campus_memberships (id, user_id, campus_id, role, state, approved_by) VALUES
    ('2a64fa3a-e0fc-503c-adce-02bcb3da03c6'::uuid, 'e4820012-90e0-5b14-8118-41534a737276'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'student', 'active', '6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid),
    ('5443bb6c-b45a-5ebd-99b8-abca84414598'::uuid, '51f5adf5-c336-515b-bc28-d96285638816'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'student', 'active', '6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid),
    ('30b7213f-711c-52fa-8a62-4edaf9aa4541'::uuid, '25bfcbde-18c3-5939-be4e-a60558db0110'::uuid, '17f7a4f1-1794-58c1-b433-4ef96e7cb086'::uuid, 'student', 'active', NULL),
    ('adf04afd-8ed4-5191-9aa2-9f29cff30ea1'::uuid, '901ba584-9990-57a1-86e8-425be48ae0fb'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'staff', 'active', '6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid),
    ('dc83e157-413f-5ce0-b4b2-9dfd7d3ecc3e'::uuid, '6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid, '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid, 'admin', 'active', '6bd60b8f-0e71-5370-bc95-0e9be8bf4cdb'::uuid)
ON CONFLICT (id) DO NOTHING;

-- 6. Fictional sample found reports + safe published listings (NIAT x CDU Hyderabad)
INSERT INTO public.reports (
    id, reporter_id, campus_id, kind, title, description, category,
    brand, colour, event_start, event_end, event_location_id, state, row_version, processing_state
) VALUES
    (
        '2e13b5ba-e459-5a7f-82e0-c10666b90390'::uuid,
        '51f5adf5-c336-515b-bc28-d96285638816'::uuid,
        '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
        'found',
        'Black wireless headphones',
        'Over-ear headphones in a soft case.',
        'electronics',
        NULL,
        'black',
        '2026-12-10T04:00:00Z'::timestamptz,
        '2026-12-10T05:00:00Z'::timestamptz,
        'fe4f63ed-10bc-55ca-912d-f1fd7fe74438'::uuid,
        'open',
        1,
        'succeeded'
    ),
    (
        'be1b6720-df62-5446-b6b4-b93f402233ee'::uuid,
        '51f5adf5-c336-515b-bc28-d96285638816'::uuid,
        '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
        'found',
        'Charcoal USB-C power bank',
        'Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.',
        'electronics',
        NULL,
        'charcoal',
        '2026-12-10T06:00:00Z'::timestamptz,
        '2026-12-10T07:00:00Z'::timestamptz,
        '3e092fcb-3b81-5266-90e3-57af6adafb48'::uuid,
        'open',
        1,
        'succeeded'
    ),
    (
        '3f8eb28e-46ac-5889-864d-7512e443ee7b'::uuid,
        '901ba584-9990-57a1-86e8-425be48ae0fb'::uuid,
        '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
        'found',
        'Blue steel insulated bottle',
        'Matte blue insulated water bottle left on the reading room side table.',
        'accessories',
        NULL,
        'blue',
        '2026-12-09T09:00:00Z'::timestamptz,
        '2026-12-09T10:00:00Z'::timestamptz,
        'fe4f63ed-10bc-55ca-912d-f1fd7fe74438'::uuid,
        'open',
        1,
        'succeeded'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.report_listings (
    report_id, campus_id, safe_title, safe_description, category,
    approximate_location_id, event_date, safe_attributes, publication_state, source_version
) VALUES
    (
        '2e13b5ba-e459-5a7f-82e0-c10666b90390'::uuid,
        '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
        'Black wireless headphones',
        'Over-ear headphones in a soft case.',
        'electronics',
        'fe4f63ed-10bc-55ca-912d-f1fd7fe74438'::uuid,
        '2026-12-10'::date,
        '{"colour":"black"}'::jsonb,
        'published',
        1
    ),
    (
        'be1b6720-df62-5446-b6b4-b93f402233ee'::uuid,
        '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
        'Charcoal USB-C power bank',
        'Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.',
        'electronics',
        '3e092fcb-3b81-5266-90e3-57af6adafb48'::uuid,
        '2026-12-10'::date,
        '{"colour":"charcoal"}'::jsonb,
        'published',
        1
    ),
    (
        '3f8eb28e-46ac-5889-864d-7512e443ee7b'::uuid,
        '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
        'Blue steel insulated bottle',
        'Matte blue insulated water bottle left on the reading room side table.',
        'accessories',
        'fe4f63ed-10bc-55ca-912d-f1fd7fe74438'::uuid,
        '2026-12-09'::date,
        '{"colour":"blue"}'::jsonb,
        'published',
        1
    )
ON CONFLICT (report_id) DO NOTHING;

-- 7. Sample physical custody receipt at Collection Desk (for demo handover readiness)
INSERT INTO public.custody_events (found_report_id, campus_id, staff_id, location_id, action, note_private)
SELECT
    '2e13b5ba-e459-5a7f-82e0-c10666b90390'::uuid,
    '569797cd-c47d-5e74-ad62-dee8967645f6'::uuid,
    '901ba584-9990-57a1-86e8-425be48ae0fb'::uuid,
    'b3db1dd6-dbf7-5713-94e9-877de5c214d3'::uuid,
    'received',
    'Demo seed custody entry at Collection Desk.'
WHERE NOT EXISTS (
    SELECT 1 FROM public.custody_events
     WHERE found_report_id = '2e13b5ba-e459-5a7f-82e0-c10666b90390'::uuid
);
