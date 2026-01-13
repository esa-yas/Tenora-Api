export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'tenora-access-secret-key-dev',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'tenora-refresh-secret-key-dev',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  },
  bcrypt: {
    saltRounds: 10,
  },
  billing: {
    defaultQuota: 1000,
    tiers: [
      { min: 0, max: 100, ratePerCall: 0.10 },
      { min: 101, max: 500, ratePerCall: 0.08 },
      { min: 501, max: Infinity, ratePerCall: 0.05 },
    ],
  },
  pagination: {
    defaultPage: 1,
    defaultLimit: 20,
    maxLimit: 100,
  },
};
