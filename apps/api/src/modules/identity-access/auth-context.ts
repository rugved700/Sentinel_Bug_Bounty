import {
  IdentitySessionRecord,
  IdentityUserRecord,
} from './repositories/identity.repository';

export interface AuthContext {
  user: IdentityUserRecord;
  session: IdentitySessionRecord;
}

export interface RequestWithAuth {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  route?: { path?: string };
  path?: string;
  socket?: { remoteAddress?: string };
  params?: Record<string, string>;
  authContext?: AuthContext;
  adminReason?: string;
}
