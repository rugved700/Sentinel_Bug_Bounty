import type { Metadata } from 'next';
import { AccountSecurityView } from '../../../../components/account-security-view';

export const metadata: Metadata = {
  title: 'Account security | Project Sentinel',
};

export default function AccountSecurityPage() {
  return <AccountSecurityView />;
}
