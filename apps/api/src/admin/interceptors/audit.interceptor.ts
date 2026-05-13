import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';

const SENSITIVE_KEYS = new Set(['password', 'passwordHash', 'token', 'newPassword', 'oldPassword']);

const SKIP_PATHS = ['/api/auth/login', '/api/auth/refresh', '/api/admin/audit-log'];

function redact(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  return Object.fromEntries(
    Object.entries(body as Record<string, unknown>).filter(([k]) => !SENSITIVE_KEYS.has(k)),
  );
}

function deriveEntity(routePath: string): string {
  const stripped = routePath.replace(/^\/api\//, '');
  const segments = stripped.split('/').filter(Boolean);
  if (segments[0] === 'admin' && segments[1]) return segments[1];
  return segments[0] ?? 'unknown';
}

function resolvedPath(req: Request): string {
  const route = req.route as { path?: string } | undefined;
  if (route?.path) return (req.baseUrl ?? '') + route.path;
  // TODO: req.route unavailable — UUID/cuid segments approximated
  return req.path
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '/:id')
    .replace(/\/c[a-z0-9]{24,}/g, '/:id');
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();

    if (req.method === 'GET') return next.handle();
    if (SKIP_PATHS.some((p) => req.path.startsWith(p))) return next.handle();

    return next.handle().pipe(
      tap((body: unknown) => {
        void (async () => {
          const res = context.switchToHttp().getResponse<Response>();
          if (res.statusCode < 200 || res.statusCode >= 300) return;

          const path = resolvedPath(req);
          const actorId = (req as Request & { user?: { id: string } }).user?.id ?? null;
          const action = `${req.method} ${path}`;
          const entity = deriveEntity(path);
          const entityId =
            (req.params as Record<string, string>)['id'] ??
            (body && typeof body === 'object' ? (body as Record<string, unknown>)['id'] : null) ??
            null;

          await this.prisma.auditLog.create({
            data: {
              actorId,
              action,
              entity,
              entityId: typeof entityId === 'string' ? entityId : '',
              payload: redact(req.body) as object,
            },
          });
        })();
      }),
    );
  }
}
