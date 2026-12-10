NinerSkillsQuest – Local Setup and Troubleshooting

Problem Encountered

During local application testing, the frontend started successfully using Vite. However, the application could not retrieve information from the backend API.

The following error appeared in the terminal:

ECONNREFUSED 127.0.0.1:3001

Cause

The frontend could not establish a connection with the backend API. Reviewing the project documentation revealed that the application requires a separately running API server and a configured PostgreSQL database.

Recommended Solution

Verify that Node.js 22.12 or newer is installed.

Install project dependencies using npm install.

Configure a local PostgreSQL database.

Configure DATABASE_URL in the .env file.

Generate the Prisma client using npm run db:generate.

Apply database migrations using npm run db:migrate:deploy.

Populate the demo catalog using npm run db:seed.

Start the backend using npm run dev:api.

Start the frontend in a separate terminal using npm run dev.

Recommended Improvements

Provide clearer error messages when the backend is unavailable.

Implement a backend health check.

Include a startup checklist for new developers.

Document common database configuration errors.

Lessons Learned

This investigation demonstrated the importance of understanding how the frontend, backend, and database communicate within a full-stack application.

Verification Status

Frontend startup and the API connection error were confirmed during local testing. Successful backend connectivity and database initialization have not yet been verified.