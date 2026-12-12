# Render Environment Variables

Add these environment variables in your Render dashboard for the manejam-backend service:

## Database
- `DATABASE_URL` - PostgreSQL connection string (automatically set by Render database)
- `DIRECT_URL` - Direct PostgreSQL connection string for migrations (automatically set by Render database)

## Application
- `NODE_ENV` - Set to `production`
- `NEXT_PUBLIC_APP_URL` - Your deployed application URL (e.g., `https://manejam-backend.onrender.com`)

## Google OAuth (Optional - for Google sign-in)
- `GOOGLE_CLIENT_ID` - Google OAuth client ID
- `GOOGLE_CLIENT_SECRET` - Google OAuth client secret

## Cloudflare R2 (Optional - for file storage)
- `R2_ENDPOINT` - R2 endpoint URL
- `R2_ACCESS_KEY_ID` - R2 access key ID
- `R2_SECRET_ACCESS_KEY` - R2 secret access key
- `R2_BUCKET_NAME` - R2 bucket name
- `R2_PUBLIC_URL` - Public URL for R2 bucket (if using custom domain)

## Other Services (Optional)
- `RESEND_API_KEY` - Resend API key for emails
- `SVIX_API_KEY` - Svix API key for webhooks
