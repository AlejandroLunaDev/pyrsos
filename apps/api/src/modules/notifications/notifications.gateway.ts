import type { IncomingMessage } from 'node:http';
import { randomBytes } from 'node:crypto';
import type { RealtimeEvent } from '@repo/contracts';
import { Logger } from '@nestjs/common';
import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { WebSocket } from 'ws';

const TICKET_MS = 60_000;
const PING_MS = 25_000;

/**
 * wss://<api>/realtime?ticket=<one-time ticket>. The only door of this API open to browsers: the ticket comes from
 * POST /me/realtime-ticket (the web's server, with the session), lives 60 s, works once, and only lets its owner
 * hear their own notifications. The socket only receives; nothing is accepted from it.
 */
// shortcut: tickets and sockets live in this process; with more than one API instance, move them to Postgres
// (a tickets table and LISTEN/NOTIFY).
@WebSocketGateway({ path: '/realtime' })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger('Realtime');
  private readonly tickets = new Map<string, { userId: string; expires: number }>();
  private readonly sockets = new Map<string, Set<WebSocket>>();
  private readonly owner = new WeakMap<WebSocket, string>();

  constructor() {
    // Render's proxy closes a silent socket; the ping keeps it open and drops the dead ones.
    setInterval(() => {
      for (const set of this.sockets.values())
        for (const socket of set) socket.ping();
    }, PING_MS).unref();
  }

  ticket(userId: string): { ticket: string; expiresIn: number } {
    const now = Date.now();
    for (const [t, v] of this.tickets) if (v.expires < now) this.tickets.delete(t);
    const ticket = randomBytes(32).toString('base64url');
    this.tickets.set(ticket, { userId, expires: now + TICKET_MS });
    return { ticket, expiresIn: TICKET_MS / 1000 };
  }

  handleConnection(socket: WebSocket, request: IncomingMessage): void {
    const ticket = new URL(request.url ?? '', 'http://x').searchParams.get('ticket') ?? '';
    const entry = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    if (!entry || entry.expires < Date.now()) {
      socket.close(4401, 'invalid ticket');
      return;
    }
    this.owner.set(socket, entry.userId);
    const set = this.sockets.get(entry.userId) ?? new Set();
    set.add(socket);
    this.sockets.set(entry.userId, set);
    this.send(socket, { type: 'ready' });
  }

  handleDisconnect(socket: WebSocket): void {
    const userId = this.owner.get(socket);
    const set = userId ? this.sockets.get(userId) : undefined;
    set?.delete(socket);
    if (userId && set?.size === 0) this.sockets.delete(userId);
  }

  push(userId: string, event: RealtimeEvent): void {
    for (const socket of this.sockets.get(userId) ?? []) this.send(socket, event);
  }

  private send(socket: WebSocket, event: RealtimeEvent) {
    try {
      socket.send(JSON.stringify(event));
    } catch (error) {
      this.logger.warn(`send failed: ${(error as Error).message}`);
    }
  }
}
