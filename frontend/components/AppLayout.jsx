import React, { memo } from 'react';
import Sidebar from './Sidebar';
import EmailVerificationBanner from './EmailVerificationBanner';
import Shell from './kit/Shell';

const AppLayout = memo(function AppLayout({ children }) {
  return (
    <Shell title="EcoPulse" renderNav={(close) => <Sidebar onClose={close} />}>
      <EmailVerificationBanner />
      {children}
    </Shell>
  );
});

export default AppLayout;
