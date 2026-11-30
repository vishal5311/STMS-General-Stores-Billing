# STMS General Stores – POS: deploy steps

1. **Supabase** – new project › SQL Editor › run `supabase-schema.sql`.
   - Authentication › Users › Add user: one store login (email + strong password).
   - Run the STEP 2 lines at the bottom of the SQL file with that email.
   - Authentication › Providers › Email: turn off "Allow new users to sign up".
2. **index.html** – at the top of the script, fill in
   `const CLOUD={url:'https://YOUR-PROJECT.supabase.co',anonKey:'YOUR-ANON-KEY'};`
   (Supabase › Project Settings › API).
3. **Netlify** – Add new site › Deploy manually › drag this whole folder in.
4. **First computer** – open the site › Cloud setup (on the login screen) › sign in with the
   store login › log in as ADMIN and create the ADMIN password.
5. **Other counters** – open the site › Cloud setup › sign in › wait for "Cloud: synced" ›
   then log in. Users, passwords, products and stock arrive from the cloud.

Each counter number (Counter1, Counter2 …) should be used on one computer at a time;
bill numbers run separately per counter.
