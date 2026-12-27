import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import SearchOverlay from '@/components/SearchOverlay.jsx';
import LoadingState from '@/components/LoadingState.jsx';
import PageContainer from '@/components/PageContainer.jsx';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { SearchProvider } from '@/hooks/SearchContext.jsx';
import { AuthProvider } from '@/hooks/useAuth.jsx';
import { CatalogProvider, useCatalog } from '@/hooks/useCatalog.jsx';
import HomeRoute from '@/pages/HomeRoute.jsx';
import Anime1979 from '@/pages/Anime1979.jsx';
import Anime2005 from '@/pages/Anime2005.jsx';
import Movies from '@/pages/Movies.jsx';
import Historical1973 from '@/pages/Historical1973.jsx';
import Manga from '@/pages/Manga.jsx';
import EpisodeDetails from '@/pages/EpisodeDetails.jsx';
import MovieDetails from '@/pages/MovieDetails.jsx';
import Characters from '@/pages/Characters.jsx';
import CharacterDetails from '@/pages/CharacterDetails.jsx';
import Gadgets from '@/pages/Gadgets.jsx';
import GadgetDetails from '@/pages/GadgetDetails.jsx';
import Search from '@/pages/Search.jsx';
import About from '@/pages/About.jsx';
import Credits from '@/pages/Credits.jsx';
import Privacy from '@/pages/Privacy.jsx';
import Customize from '@/pages/Customize.jsx';
import Contribute from '@/pages/Contribute.jsx';
import Statistics from '@/pages/Statistics.jsx';
import ContributionLog from '@/pages/ContributionLog.jsx';
import Account from '@/pages/Account.jsx';
import Staff from '@/pages/Staff.jsx';
import OwnerPanel from '@/pages/OwnerPanel.jsx';
import Play from '@/pages/Play.jsx';
import PublicProfile from '@/pages/PublicProfile.jsx';
import Settings from '@/pages/Settings.jsx';
import AccountSettings from '@/pages/AccountSettings.jsx';
import SettingsTopBar from '@/pages/SettingsTopBar.jsx';
import BanBanner from '@/components/BanBanner.jsx';
import SettingsSync from '@/components/SettingsSync.jsx';
import DiscordPopup from '@/components/DiscordPopup.jsx';
import GiftReveal from '@/components/GiftReveal.jsx';
import NotFound from '@/pages/NotFound.jsx';

// Pages are imported eagerly, not code-split: the whole app is small, and a
// single bundle makes every navigation instantaneous, no chunk request, no
// Suspense flicker on first visit to a page.

function ScrollToTop() {
  const { pathname, state } = useLocation();
  useEffect(() => {
    // Prev/next navigation from the bottom of an episode or movie page passes
    // preserveScroll so the reader stays where they were instead of being
    // thrown back to the top of every new page.
    if (state?.preserveScroll) return;
    // html { scroll-behavior: smooth } would turn this into a long animated
    // scroll while the new page is already fading in, which reads as the
    // background glitching. Navigation jumps are always instant.
    const root = document.documentElement;
    const restore = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    root.style.scrollBehavior = restore;
  }, [pathname, state]);
  return null;
}

// Old links pointed at /anime/1973/... before the 1973 series moved to the historical section.
function MoveToHistorical() {
  const { id } = useParams();
  return <Navigate to={id ? `/historical/1973/${id}` : '/historical/1973'} replace />;
}

function Routed() {
  const { pathname } = useLocation();
  // The fullscreen player must not live inside the animated <main>: the
  // page-in animation carries a transform, and a transformed ancestor turns
  // position:fixed into position:relative-to-main, the player would render
  // 40px tall instead of filling the viewport. The player draws itself.
  if (pathname.startsWith('/play')) {
    return (
      <Routes>
        <Route path="/play" element={<Play />} />
      </Routes>
    );
  }
  return (
    <main
      id="main"
      className="site-main"
      key={pathname}
      tabIndex={-1}
    >
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/gift" element={<HomeRoute />} />
        <Route path="/anime/1979" element={<Anime1979 />} />
        <Route path="/anime/2005" element={<Anime2005 />} />
        <Route path="/movies" element={<Movies />} />
        <Route path="/historical/1973" element={<Historical1973 />} />
        <Route path="/manga" element={<Manga />} />
        <Route path="/anime/1973" element={<MoveToHistorical />} />
        <Route path="/anime/1979/:id" element={<EpisodeDetails seriesId="anime-1979" />} />
        <Route path="/anime/2005/:id" element={<EpisodeDetails seriesId="anime-2005" />} />
        <Route path="/historical/1973/:id" element={<EpisodeDetails seriesId="anime-1973" />} />
        <Route path="/anime/1973/:id" element={<MoveToHistorical />} />
        <Route path="/movies/:id" element={<MovieDetails />} />
        <Route path="/characters" element={<Characters />} />
        <Route path="/characters/:id" element={<CharacterDetails />} />
        <Route path="/gadgets" element={<Gadgets />} />
        <Route path="/gadgets/:id" element={<GadgetDetails />} />
        <Route path="/search" element={<Search />} />
        <Route path="/about" element={<About />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/customize" element={<Customize />} />
        <Route path="/contribute" element={<Contribute />} />
        <Route path="/stats" element={<Statistics />} />
        <Route path="/log" element={<ContributionLog />} />
        <Route path="/play" element={<Play />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/top-bar" element={<SettingsTopBar />} />
        <Route path="/settings/account" element={<AccountSettings />} />
        <Route path="/account" element={<Account />} />
        <Route path="/staff" element={<Staff />} />
        <Route path="/owner" element={<OwnerPanel />} />
        {/* Public contributor profiles live under /account/<username>, a
            dedicated prefix that can never shadow or be shadowed by any
            archive route (past, present or future), and never hijacks the
            404. /account itself stays the signed-in user's own profile. */}
        <Route path="/account/:username" element={<PublicProfile />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </main>
  );
}

function RoutedWithCatalog() {
  const { ready, error } = useCatalog();
  if (error) {
    return (
      <main id="main" className="site-main">
        <PageContainer>
          <div className="empty-state" role="alert">
            <span className="empty-state__icon" aria-hidden="true">!</span>
            <h1>The archive could not be loaded</h1>
            <p>The catalogue data did not arrive. Refresh the page to try again.</p>
          </div>
        </PageContainer>
      </main>
    );
  }
  if (!ready) {
    return (
      <main id="main" className="site-main">
        <PageContainer><LoadingState label="Loading the archive…" /></PageContainer>
      </main>
    );
  }
  return <Routed />;
} 

export default function App() {
  return (
    <AuthProvider>
    <CatalogProvider>
      <SearchProvider>
        <a href="#main" className="skip-link">Skip to content</a>
        <BanBanner />
        <SettingsSync />
        <Header />
        <ScrollToTop />
        <ErrorBoundary>
          <RoutedWithCatalog />
        </ErrorBoundary>
        <Footer />
        <SearchOverlay />
        <DiscordPopup />
        <GiftReveal />
      </SearchProvider>
    </CatalogProvider>
    </AuthProvider>
  );
}
