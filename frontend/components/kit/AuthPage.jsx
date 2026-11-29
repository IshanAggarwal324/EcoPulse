import React from 'react';

// Single centred form on a plain background.
const AuthPage = ({ logo, title, subtitle, error, children }) => (
  <main className="min-h-[100dvh] bg-bg flex flex-col justify-center px-4 py-8">
    <div className="mx-auto w-full max-w-sm">
      <img src={logo} alt="EcoPulse" className="mx-auto h-16 w-auto rounded-md" />
      <h1 className="mt-4 text-center text-2xl font-semibold text-fg">{title}</h1>
      <p className="mt-1 text-center text-sm text-muted">{subtitle}</p>
      <div className="panel mt-6 p-6">
        {error && (
          <p role="alert" className="notice mb-4 bg-danger-soft border-danger-line text-danger-text">{error}</p>
        )}
        {children}
      </div>
    </div>
  </main>
);

export default AuthPage;
