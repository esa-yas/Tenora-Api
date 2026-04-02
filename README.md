# Tenora API

Multi-tenant task management and billing API built with Express.js and TypeScript.

## Overview

Tenora is a backend API service that provides task management, organization management, and usage-based billing for multi-tenant SaaS applications. It features JWT-based authentication, role-based access control, API key management, and tiered billing.

## Getting Started

```bash
cp .env.example .env
npm install
npm run dev
```

The server starts at `http://localhost:3000`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Start production server |
| `npm test` | Run test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run lint` | Type-check without emitting |

## API Reference

### Authentication

```
POST   /api/auth/register    Register a new user
POST   /api/auth/login       Login and receive JWT tokens
POST   /api/auth/refresh     Refresh access token
GET    /api/auth/me          Get current user profile
```

### Organizations

```
POST   /api/orgs                          Create organization
GET    /api/orgs                          List user organizations
GET    /api/orgs/:orgId                   Get organization details
PUT    /api/orgs/:orgId                   Update organization
DELETE /api/orgs/:orgId                   Delete organization
GET    /api/orgs/:orgId/members           List members
POST   /api/orgs/:orgId/members           Add member
PUT    /api/orgs/:orgId/members/:userId   Update member role
DELETE /api/orgs/:orgId/members/:userId   Remove member
```

### Tasks

```
POST   /api/orgs/:orgId/tasks             Create task
GET    /api/orgs/:orgId/tasks             List tasks (paginated, filterable)
GET    /api/orgs/:orgId/tasks/:taskId     Get task details
PUT    /api/orgs/:orgId/tasks/:taskId     Update task
DELETE /api/orgs/:orgId/tasks/:taskId     Delete task
```

### Billing

```
GET    /api/orgs/:orgId/billing           Get billing info and cost breakdown
GET    /api/orgs/:orgId/billing/usage     Get usage history
PUT    /api/orgs/:orgId/billing/quota     Update API quota
```

### API Keys

```
POST   /api/orgs/:orgId/api-keys          Generate API key
GET    /api/orgs/:orgId/api-keys          List API keys
DELETE /api/orgs/:orgId/api-keys/:keyId   Revoke API key
```

### Health

```
GET    /api/health    Server health check
```

## Authentication

Requests are authenticated via:

- **JWT Bearer Token**: `Authorization: Bearer <token>`
- **API Key**: `X-API-Key: tenora_<key>`

## Roles

| Role | Permissions |
|------|------------|
| `owner` | Full access — delete org, manage all roles |
| `admin` | Update org, manage members, create API keys |
| `member` | Read access, create/update tasks |

## Project Structure

```
src/
├── config/           Configuration and constants
├── database/         In-memory data store and entity types
├── middlewares/      Auth, RBAC, error handling, quota enforcement
├── modules/
│   ├── auth/         Registration, login, JWT management
│   ├── users/        User profile operations
│   ├── organizations/  Organization and member management
│   ├── tasks/        Task CRUD, assignment, status tracking
│   ├── billing/      Quota tracking and cost calculation
│   └── api-keys/     API key generation and revocation
├── utils/            Error classes, pagination, response helpers
├── app.ts            Express application setup
└── server.ts         Server entry point
```

## Testing

Tests are organized into unit, integration, and edge-case categories:

```bash
npm test                 # Run all tests
npm run test:watch       # Watch mode
npm run test:coverage    # With coverage
```

## Docker

```bash
docker build -t tenora-api .
docker run -p 3000:3000 tenora-api
```

## Environment Variables

See `.env.example` for all available configuration options.

## License

MIT
