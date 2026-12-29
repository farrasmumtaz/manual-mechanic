import { queryClient } from './queryClient';

/** Invalidate only after server success, including cached pages that are not mounted. */
export function invalidateAfterMutation(path: string): void {
  let roots: string[] = [];
  if (path === '/profile') roots = ['profile', 'session'];
  else if (path === '/inbox/read') roots = ['inbox'];
  else if (path === '/services/llm/check') roots = ['services'];
  else if (path.startsWith('/technicians')) roots = ['team', 'technicians', 'work-orders', 'assignment-options', 'case-context'];
  else if (path.startsWith('/inventory')) roots = ['inventory', 'stock-movements', 'overview', 'case-context'];
  else if (path.startsWith('/manuals')) roots = ['uploaded-manuals', 'knowledge-documents'];
  else if (path === '/auto') roots = ['overview'];
  else if (path.startsWith('/procurement') || path.startsWith('/verifications') || path.startsWith('/case-history') || path.startsWith('/demo')) {
    roots = ['components', 'component-detail', 'verifications', 'purchase-orders', 'purchase-order', 'purchases', 'audit-events', 'inventory', 'stock-movements', 'overview', 'cases', 'case', 'case-context', 'work-orders', 'demo-session'];
  }
  else if (/^\/(cases|work-orders|scenario)\//.test(path) || ['/diagnose', '/chat', '/danger-reports', '/review-requests', '/triage'].includes(path)) {
    roots = ['overview', 'readings', 'cases', 'case', 'case-context', 'work-orders', 'assignment-options', 'inventory', 'stock-movements', 'technicians', 'team', 'purchases', 'notifications', 'inbox'];
  }
  if (roots.length) void queryClient.invalidateQueries({ predicate: (query) => roots.includes(String(query.queryKey[0])) });
}
