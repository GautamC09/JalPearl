# JalPearl

## Deployment notes

For Supabase email sign-up and password reset links, set a public site URL in your Vercel environment, for example `VITE_APP_URL=https://your-domain.com`.

Also add the same production URL to Supabase Authentication URL configuration so confirmation and recovery links are allowed to redirect back to the deployed site instead of `localhost`.