// What a profile page shows while it loads: the same boxes in the same places,
// with grey shapes where the text will be, so nothing appears out of nowhere.
import ContributionCalendar from './ContributionCalendar.jsx';

const NO_DAYS = new Map();
export const Bone = ({ w = '100%', h = '1em' }) => <span className="bone" aria-hidden="true" style={{ width: w, height: h }} />;

export function HeaderSkeleton() {
  return (
    <div className="profile-header" role="status" aria-label="Loading the profile">
      <span className="bone bone--round" aria-hidden="true" />
      <div className="profile-header__main bones">
        <Bone w="min(240px, 70%)" h="2rem" />
        <Bone w="110px" />
        <Bone w="190px" />
      </div>
    </div>
  );
}

/** The numbers beside the calendar, as in ArchiveImpact.jsx. */
export function ImpactSkeleton() {
  return (
    <div className="impact" aria-hidden="true">
      <div className="bones">
        <Bone w="min(260px, 85%)" h="1.5rem" />
        <Bone h="8px" />
        <Bone w="min(230px, 70%)" />
      </div>
      <div className="impact__facts">
        {[0, 1, 2, 3].map((n) => <div key={n} className="bones"><Bone w="60%" h="0.85rem" /><Bone w="45%" h="1.4rem" /></div>)}
      </div>
      <div className="bones">
        <Bone w="130px" h="1.1rem" />
        {['100%', '72%', '55%', '44%', '38%'].map((w) => <Bone key={w} w={w} h="0.95rem" />)}
      </div>
    </div>
  );
}

/** The whole activity part: this month without any activity yet. */
export function ActivitySkeleton({ impact = true }) {
  return (
    <div className="profile-activity is-loading" role="status" aria-label="Loading the activity">
      <div inert><ContributionCalendar activity={NO_DAYS} /></div>
      {impact ? <ImpactSkeleton /> : null}
    </div>
  );
}

export function HistorySkeleton() {
  return (
    <div className="bones" role="status" aria-label="Loading the contributions">
      {[0, 1, 2, 3, 4].map((n) => <span key={n} className="log-item" aria-hidden="true"><Bone w="38px" /><Bone w={`${52 - n * 6}%`} /></span>)}
    </div>
  );
}
