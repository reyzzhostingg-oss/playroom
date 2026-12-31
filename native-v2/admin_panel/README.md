# NEXUS CHAT Super Admin Panel

Planned stack: Next.js + TypeScript + Tailwind CSS, connected only to the NEXUS CHAT Node.js API.

The panel is not implemented in this foundation milestone. Planned modules:
- Owner / Super Admin / Admin / Moderator RBAC.
- User and session management.
- Moderation reports and sanctions.
- Group/channel/game management.
- Push notification broadcast and delivery logs.
- Feature flags, maintenance mode, economy and AI configuration.
- Audit logs and API/database health.

Every privileged operation must be authorized by the API, not only by client-side UI state.