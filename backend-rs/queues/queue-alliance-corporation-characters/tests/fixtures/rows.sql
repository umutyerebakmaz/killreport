-- Alliances and corporations naming players, NPCs and 0, and one character
-- already in the database.
INSERT INTO public.alliances (id, name, ticker, date_founded, creator_corporation_id, creator_id, updated_at) VALUES
    (99000001, 'Alliance', 'ALLY', CURRENT_TIMESTAMP, 98000001, 90000003, CURRENT_TIMESTAMP),
    (99000002, 'Founded By Nobody', 'NONE', CURRENT_TIMESTAMP, 98000001, 0, CURRENT_TIMESTAMP);
INSERT INTO public.corporations (id, name, ticker, member_count, ceo_id, creator_id, tax_rate, updated_at) VALUES
    (98000001, 'Player Corp', 'PLYR', 1, 90000001, 90000002, 0.1, CURRENT_TIMESTAMP),
    (98000002, 'Same People', 'SAME', 1, 90000001, 90000003, 0.1, CURRENT_TIMESTAMP),
    (1000125, 'NPC Corp', 'NPC', 1, 3004029, 1, 0.1, CURRENT_TIMESTAMP),
    (98000003, 'Old Corp', 'OLD', 1, 999999, 2112000001, 0.1, CURRENT_TIMESTAMP);
INSERT INTO public.characters (id, name, corporation_id, birthday, bloodline_id, race_id, gender, updated_at) VALUES
    (90000002, 'Known', 98000001, CURRENT_TIMESTAMP, 1, 1, 'male', CURRENT_TIMESTAMP);
