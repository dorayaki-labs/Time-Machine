// "/" is one page for guests and another for people who are signed in.
import { useAuth } from '@/hooks/useAuth.jsx';
import { useCatalog } from '@/hooks/useCatalog.jsx';
import { useMember } from '@/hooks/useMember.js';
import { HomeSkeleton } from '@/components/Skeletons.jsx';
import Home from './Home.jsx';
import MemberHome from './MemberHome.jsx';

export default function HomeRoute() {
  const { ready } = useAuth();
  const member = useMember();
  const { full } = useCatalog();
  // The daily picks choose from the details, so they wait for them.
  if (member && !full) return <HomeSkeleton />;
  if (member) return <MemberHome key={member.id} member={member} />;
  // The session is still being read: wait, so members never see the guest
  // page flash by first.
  if (!ready) return <HomeSkeleton />;
  return <Home />;
}
