import { handleApiRequest } from './router.js';
import { createRepository } from '../repositories/index.js';

const repo = createRepository();

/**
 * AWS Lambda Proxy Handler for Amazon API Gateway.
 */
export const handler = async (event) => {
  const method = event.httpMethod || event.requestContext?.http?.method || 'GET';
  const path = event.path || event.rawPath || '/';
  const query = event.queryStringParameters || {};
  const headers = event.headers || {};

  let body = null;
  if (event.body) {
    try {
      body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
    } catch {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({ error: 'Invalid JSON body' }),
      };
    }
  }

  // When Cognito JWT claims are present, map cognito:groups to RBAC role
  const claims = event.requestContext?.authorizer?.claims;
  if (claims && claims['cognito:groups']) {
    const groups = Array.isArray(claims['cognito:groups'])
      ? claims['cognito:groups']
      : String(claims['cognito:groups']).split(',');
    if (groups.includes('Administrator')) headers['x-user-role'] = 'Administrator';
    else if (groups.includes('NGO Manager')) headers['x-user-role'] = 'NGO Manager';
    else if (groups.includes('Volunteer')) headers['x-user-role'] = 'Volunteer';
  }

  const result = await handleApiRequest({ method, path, query, body, headers, repo });

  return {
    statusCode: result.statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-User-Role',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    },
    body: JSON.stringify(result.body),
  };
};
