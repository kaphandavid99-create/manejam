# Deploy to Render

This guide will help you deploy the Manejam backend to Render.

## Prerequisites

- A Render account (https://render.com)
- Your code pushed to a GitHub repository
- (Optional) Google OAuth credentials for sign-in
- (Optional) Cloudflare R2 credentials for file storage

## Deployment Steps

### 1. Push Code to GitHub

Make sure your code is pushed to a GitHub repository that Render can access.

```bash
git add .
git commit -m "Add Render deployment configuration"
git push origin main
```

### 2. Create a New Web Service on Render

1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click **New +** → **Web Service**
3. Connect your GitHub repository
4. Render will automatically detect the `render.yaml` file and use its configuration

### 3. Database Setup

The `render.yaml` file automatically creates a PostgreSQL database named `manejam-db`. 

After deployment, you'll need to run database migrations:

1. Go to your web service in Render
2. Click **Shell** in the left sidebar
3. Run the following commands:

```bash
npx prisma generate
npx prisma migrate deploy
```

### 4. Configure Environment Variables

Add the following environment variables in your Render web service (see `RENDER_ENV_VARS.md` for details):

**Required:**
- `NEXT_PUBLIC_APP_URL` - Your deployed application URL (e.g., `https://your-app.onrender.com`)

**Optional (for Google OAuth):**
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

**Optional (for file storage):**
- `R2_ENDPOINT`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`
- `R2_PUBLIC_URL`

**Optional (for other services):**
- `RESEND_API_KEY`
- `SVIX_API_KEY`

### 5. Deploy

Render will automatically deploy when you push to your connected branch. You can also trigger a manual deploy from the Render dashboard.

### 6. Verify Deployment

Once deployed, check the health endpoint:
```
https://your-app.onrender.com/api/health
```

You should see a JSON response like:
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Notes

- The free tier on Render has limitations (sleeps after inactivity, build time limits)
- For production, consider upgrading to a paid plan
- The database connection is automatically handled by Render's database service
- Cron jobs configured in `vercel.json` will need to be set up separately on Render using cron jobs or a similar service

## Troubleshooting

**Build fails:**
- Check the build logs in Render
- Ensure all dependencies are in `package.json`

**Database connection errors:**
- Verify `DATABASE_URL` is set correctly
- Run migrations manually via the Render shell

**Environment variable errors:**
- Ensure all required environment variables are set in the Render dashboard
- Restart the service after adding new environment variables
