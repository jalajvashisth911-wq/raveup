import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Temporary diagnostic: reports how the server sees this caller.
export default async function (req) {
  const base44 = createClientFromRequest(req);
  const out: Record<string, any> = {};
  out.hasAuthHeader = !!req.headers.get('authorization');
  out.authHeaderPrefix = (req.headers.get('authorization') || '').slice(0, 12);
  try {
    out.isAuthenticated = await base44.auth.isAuthenticated();
  } catch (e) {
    out.isAuthenticatedError = e.message;
  }
  try {
    const u = await base44.auth.me();
    out.me = u ? { id: u.id, role: u.role, email: u.email } : null;
  } catch (e) {
    out.meError = e.message;
  }
  return Response.json(out);
}