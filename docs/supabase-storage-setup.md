# Supabase Storage

## Bucket and access

Create the `portal-assets` bucket for images, videos, and documents that are intended to be public. A public URL can be read by anyone who has that URL. Do not put internal files, personal data, or credentials in this bucket.

Allow the MIME types used by the application:

- Images: JPEG, PNG, WebP, GIF.
- Videos: MP4, WebM, and QuickTime where used.
- Documents: PDF, DOC, DOCX for module attachments.

Application-side limits: PDFs and gallery photos are 2 MB; most content images are 5 MB; videos are 100 MB. Set the Storage limit to at least 100 MB for the video upload flow, subject to the limits of your Supabase plan. If the project quota is lower, reduce the application limit too.

## Server environment

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=SERVER_ONLY_KEY
SUPABASE_STORAGE_BUCKET=portal-assets
```

Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`, include it in a client component, or commit it to Git. Store it as a secret in Vercel/VPS and rotate it if it has been shared. Restart/redeploy after changing environment values.

## Flow

1. A Server Action checks the session, tenant authorization, file type, and size.
2. Normal files pass through the server; videos use a signed upload URL so large files do not pass through the Server Actions body limit.
3. PostgreSQL stores the URL/path and metadata. Supabase Storage stores the file bytes.
4. Replaced or deleted files are removed from Storage when their references match an object in the application bucket.

Local and server instances share files only when they use the same Storage project/bucket. Separate databases do not automatically synchronize data or URLs.
