-- Private storage bucket for images used in pages (covers and image blocks).
-- Files are stored under "<user_id>/<file>", and each user can only touch
-- files inside their own folder. The app shows them through short-lived
-- signed URLs, so images stay private like the rest of a user's notes.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'page-images',
  'page-images',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can view own page images" ON storage.objects;
CREATE POLICY "Users can view own page images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'page-images' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can upload own page images" ON storage.objects;
CREATE POLICY "Users can upload own page images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'page-images' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can update own page images" ON storage.objects;
CREATE POLICY "Users can update own page images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'page-images' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can delete own page images" ON storage.objects;
CREATE POLICY "Users can delete own page images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'page-images' AND auth.uid()::text = (storage.foldername(name))[1]);
