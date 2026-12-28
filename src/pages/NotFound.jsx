import { Link } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import Icon from '@/components/Icon.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { DOOR_ART } from '@/config.js';

export default function NotFound({ title = 'Page not found', message = 'The link may be wrong, or the page may have moved.' }) {
  useDocumentTitle(title);
  return (
    <PageContainer>
      <div className="not-found">
        <img className="not-found__art" src={DOOR_ART} alt="" width="760" height="1222" />
        <div className="not-found__text" role="status">
          <p className="not-found__code">404</p>
          <h1>{title}</h1>
          <p className="not-found__message">{message}</p>
          <div className="btn-row">
            <Link to="/" className="btn btn--primary">Back to home</Link>
            <Link to="/search" className="btn btn--ghost"><Icon name="search" size={16} /> Search</Link>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
