import { Injectable, type MessageEvent, type OnModuleDestroy } from '@nestjs/common';
import { Observable, Subject, filter } from 'rxjs';

export type ChatEventType = 'message' | 'read' | 'typing' | 'presence' | 'status' | 'ping';
export type ChatAudience = 'conversation' | 'admins' | 'users';

export interface ChatEvent {
  type: ChatEventType;
  audience: ChatAudience;
  userId?: string;
  conversationId?: string;
  payload?: unknown;
}

@Injectable()
export class ChatEventsService implements OnModuleDestroy {
  private readonly subject = new Subject<ChatEvent>();
  private readonly userConnections = new Map<string, number>();
  private adminConnections = 0;

  publish(event: ChatEvent): void {
    this.subject.next(event);
  }

  streamForUser(userId: string): Observable<MessageEvent> {
    return this.createStream(
      (event) =>
        event.audience === 'users' ||
        (event.audience === 'conversation' && event.userId === userId),
      () => this.addUser(userId),
      () => this.removeUser(userId),
    );
  }

  streamForAdmin(): Observable<MessageEvent> {
    return this.createStream(
      (event) => event.audience === 'admins' || event.audience === 'conversation',
      () => this.addAdmin(),
      () => this.removeAdmin(),
    );
  }

  isSupportOnline(): boolean {
    return this.adminConnections > 0;
  }

  isUserOnline(userId: string): boolean {
    return (this.userConnections.get(userId) ?? 0) > 0;
  }

  onModuleDestroy(): void {
    this.subject.complete();
  }

  private createStream(
    predicate: (event: ChatEvent) => boolean,
    onOpen: () => void,
    onClose: () => void,
  ): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      onOpen();
      const subscription = this.subject.pipe(filter(predicate)).subscribe((event) => {
        subscriber.next({ data: JSON.stringify(event) });
      });
      const heartbeat = setInterval(() => {
        subscriber.next({ data: JSON.stringify({ type: 'ping' }) });
      }, 25_000);

      return () => {
        clearInterval(heartbeat);
        subscription.unsubscribe();
        onClose();
      };
    });
  }

  private addUser(userId: string): void {
    const next = (this.userConnections.get(userId) ?? 0) + 1;
    this.userConnections.set(userId, next);
    if (next === 1) {
      this.publish({
        type: 'presence',
        audience: 'admins',
        userId,
        payload: { online: true, userId },
      });
    }
  }

  private removeUser(userId: string): void {
    const current = this.userConnections.get(userId) ?? 0;
    if (current <= 1) {
      this.userConnections.delete(userId);
      this.publish({
        type: 'presence',
        audience: 'admins',
        userId,
        payload: { online: false, userId },
      });
      return;
    }
    this.userConnections.set(userId, current - 1);
  }

  private addAdmin(): void {
    this.adminConnections += 1;
    if (this.adminConnections === 1) {
      this.publish({ type: 'presence', audience: 'users', payload: { online: true } });
    }
  }

  private removeAdmin(): void {
    this.adminConnections = Math.max(0, this.adminConnections - 1);
    if (this.adminConnections === 0) {
      this.publish({ type: 'presence', audience: 'users', payload: { online: false } });
    }
  }
}
