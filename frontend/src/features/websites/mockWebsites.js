// Temporary placeholder data for UI development only.
// These entries do NOT represent real monitoring results and will be replaced
// by backend API data in a later milestone.
export const MOCK_WEBSITES = [
  {
    id: 1,
    name: 'Main Marketing Site',
    url: 'https://example.com',
    status: 'UP',
    responseTimeMs: 142,
    uptimePercentage: 99.98,
    lastChecked: '1 min ago',
  },
  {
    id: 2,
    name: 'Customer Portal',
    url: 'https://portal.example.com/login',
    status: 'UP',
    responseTimeMs: 215,
    uptimePercentage: 99.91,
    lastChecked: '1 min ago',
  },
  {
    id: 3,
    name: 'API Gateway Health Check',
    url: 'https://api-gateway.internal-services.example.com/v2/health/readiness-check?region=ap-south-1',
    status: 'SLOW',
    responseTimeMs: 1480,
    uptimePercentage: 98.45,
    lastChecked: '2 mins ago',
  },
  {
    id: 4,
    name: 'Billing Webhook Service',
    url: 'https://billing.example.com/webhooks/status',
    status: 'SLOW',
    responseTimeMs: 1120,
    uptimePercentage: 99.12,
    lastChecked: '2 mins ago',
  },
  {
    id: 5,
    name: 'Legacy Docs Server',
    url: 'https://docs-legacy.example.com',
    status: 'DOWN',
    responseTimeMs: null,
    uptimePercentage: 94.3,
    lastChecked: 'Just now',
  },
]