# ANVIKA Integrated Facility Management

Website source for ANVIKA Facility Management, deployed on Netlify.

## Netlify build settings
- Publish directory: `public`
- Functions directory: `netlify/functions`
- Node.js: 20 or newer
- Install dependencies from `package.json`

## Required Netlify environment variables
- `ANVIKA_ADMIN_PASSWORD` — secret, Functions/Runtime scope
- `ANVIKA_SESSION_SECRET` — long random signing secret, Functions/Runtime scope

Never commit secrets to this repository.

## Admin
Open `/admin/` after deployment. Customer enquiries are managed in Netlify Forms.

## Storage
Photos and site settings use Netlify Blobs site-wide storage. Platform quotas and usage limits may apply.
