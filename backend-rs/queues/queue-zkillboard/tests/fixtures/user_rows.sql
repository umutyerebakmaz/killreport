-- Two users, inserted out of character order; one whose access token
-- expired long ago is still queued.
INSERT INTO public.users (character_id, character_name, character_owner_hash, access_token, refresh_token, expires_at, updated_at) VALUES
    (90000002, 'Second', 'hash2', 'token', 'refresh', CURRENT_TIMESTAMP + INTERVAL '20 minutes', CURRENT_TIMESTAMP),
    (90000001, 'First', 'hash1', 'token', NULL, CURRENT_TIMESTAMP - INTERVAL '30 days', CURRENT_TIMESTAMP);
