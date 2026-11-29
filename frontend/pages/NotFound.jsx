import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

/**
 * Catch-all route target.
 *
 * Without this, an unmatched URL rendered the app chrome around an empty
 * content area, which is indistinguishable from a crashed page. `homeTo` lets
 * the admin route group point "back" at the admin root instead of the user
 * dashboard.
 */
const NotFound = ({ homeTo = '/', homeLabel = 'Back to dashboard' }) => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <main role="main" aria-labelledby="notfound-title" className="py-8">
      <h1 id="notfound-title" className="text-2xl font-semibold text-fg">Page not found</h1>
      <p className="mt-1 text-sm text-muted max-w-prose">
        Nothing is at <code className="bg-sunken rounded-sm px-1 break-all">{location.pathname}</code>. The link may
        be outdated, or the page may have moved.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={homeTo} className="btn btn-primary">{homeLabel}</Link>
        <button type="button" onClick={() => navigate(-1)} className="btn btn-secondary">Go back</button>
      </div>
    </main>
  );
};

export default NotFound;
