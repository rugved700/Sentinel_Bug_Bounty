import { Injectable } from '@nestjs/common';

export const AUTH_MAILER_PORT = Symbol('AUTH_MAILER_PORT');

export interface AuthMailMessage {
  kind: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';
  to: string;
  token: string;
  expiresAtUtc: string;
}

export interface AuthMailerPort {
  sendEmailVerification(input: { to: string; token: string; expiresAtUtc: string }): Promise<void>;
  sendPasswordReset(input: { to: string; token: string; expiresAtUtc: string }): Promise<void>;
}

const MAX_OUTBOX_MESSAGES = 500;

@Injectable()
export class InMemoryOutboxAuthMailer implements AuthMailerPort {
  private readonly messages: AuthMailMessage[] = [];

  async sendEmailVerification(input: {
    to: string;
    token: string;
    expiresAtUtc: string;
  }): Promise<void> {
    this.record({ kind: 'EMAIL_VERIFICATION', ...input });
  }

  async sendPasswordReset(input: {
    to: string;
    token: string;
    expiresAtUtc: string;
  }): Promise<void> {
    this.record({ kind: 'PASSWORD_RESET', ...input });
  }

  getDispatchedMessages(): readonly AuthMailMessage[] {
    return [...this.messages];
  }

  clear(): void {
    this.messages.length = 0;
  }

  private record(message: AuthMailMessage): void {
    if (this.messages.length >= MAX_OUTBOX_MESSAGES) {
      this.messages.shift();
    }
    this.messages.push(message);
  }
}
