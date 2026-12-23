// "/" is one page for guests and another for people who are signed in.
import { useAuth } from '@/hooks/useAuth.jsx';
import { useMember } from '@/hooks/useMember.js';
import LoadingState from '@/components/LoadingState.jsx';
import Home from './Home.jsx';
import MemberHome from './MemberHome.jsx';

export default function HomeRoute() {
  const { ready } = useAuth();
  const member = useMember();
  if (member) return <MemberHome key={member.id} member={member} />;
  // The session is still being read: wait, so members never see the guest
  // page flash by first.
  if (!ready) return <LoadingState label="Loading…" />;
  return <Home />;
}
