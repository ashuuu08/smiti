# Samiti Portal

A small, mobile-friendly member registration and samiti management app.

## Included in v1
- Member registration and login (Supabase Auth)
- Automatic unique member number (`SM-01001`, etc.)
- Admin approval / rejection of member registrations
- Admin member directory and search
- Announcements / notices
- Responsive web app and Android APK build through GitHub Actions

## Important: this project needs one-time cloud setup
You do not need to install Node.js or Android Studio on your computer if you use GitHub in the browser and GitHub Actions. You do need a Supabase project for accounts and database.

### 1. Create Supabase project
1. Open https://supabase.com and create a free project.
2. Open **SQL Editor** in your Supabase dashboard.
3. Copy all content from `supabase/schema.sql`, paste it into SQL Editor and run it.
4. Open **Project Settings → API** and copy the Project URL and `anon` / publishable key. Never use the `service_role` secret key in the app.

### 2. Upload to GitHub
1. Create a new GitHub repository, e.g. `samiti-portal`.
2. Upload all files from this ZIP, keeping folder structure intact.
3. In repository, open **Settings → Secrets and variables → Actions → Variables**.
4. Add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon / publishable key

These are public client-side values; database security is enforced by the Row Level Security policies in the SQL. Do not add the service-role key.

### 3. Make your account the first admin
1. Open the deployed app after connecting Supabase.
2. Register using your own email, password, name, mobile and village.
3. In Supabase open **SQL Editor** and run this query, replacing the email:
   ```sql
   update public.members
   set role = 'admin', status = 'approved'
   where email = 'your-email@example.com';
   ```
4. Log out and log in again. You should see the Members section and notice publishing.

### 4. Build the Android APK in GitHub
1. Push the project to the `main` branch.
2. Open your repository → **Actions**.
3. Open **Build Android APK**. It starts on push; you can also select **Run workflow**.
4. When it completes successfully, open that workflow run, scroll to **Artifacts**, and download `samiti-portal-debug-apk`.
5. Extract the ZIP on your Android phone and install `app-debug.apk`. Android may ask you to allow installation from that source.

The APK is a debug build for testing and sharing privately. For Play Store or wider public distribution, create a signed release APK/AAB and protect the signing key.

### 5. Deploy as website (optional)
Import the GitHub repository into Vercel. Add the same two environment variables in Vercel project settings and deploy. Build command: `npm run build`; output directory: `dist`.

## Before public launch
- Replace the generic name/logo with your official samiti name and logo.
- Add a privacy policy and member consent before collecting real member information.
- Restrict admin access to trusted office bearers. Keep backups of member records.
- The app currently stores basic membership details only. It does not handle payments, bank accounts, Aadhaar, or sensitive identity documents.

## Common issue
If registration fails because the confirmation email is not received, check Supabase **Authentication → URL Configuration / Email**. For initial testing, you can adjust email confirmation settings in Supabase Auth settings, but enable appropriate verification before public launch.
