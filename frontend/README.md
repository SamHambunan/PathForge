This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

Set `NEXT_PUBLIC_API_URL` to the Render API origin before building the Vercel frontend. Set `FRONTEND_URL` on Render to the Vercel frontend origin so the browser can send bearer-authenticated requests.

### Optional demo Learner

On the evaluation database, run `php artisan db:seed --class=DemoLearnerSeeder` from the Laravel backend. Use `--force` when intentionally seeding in a production environment. The seeder creates one shared demo Learner with a sample Roadmap and two graded QuickChecks, and can be run again without duplicating the records.

Set `NEXT_PUBLIC_DEMO_ENABLED=true` before building the evaluation frontend. On the login screen, select **Fill in demo credentials**, then **Log in**. Anyone who can access that screen can use the shared demo Learner.
