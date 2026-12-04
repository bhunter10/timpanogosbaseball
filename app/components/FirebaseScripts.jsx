'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

// Mounted by the root layout: Firebase is needed by data/admin pages, not the homepage.
export default function FirebaseScripts() {
  const pathname = usePathname();
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const route = basePath && (pathname === basePath || pathname?.startsWith(basePath + '/')) ? pathname.slice(basePath.length) || '/' : pathname;
  if (route === '/' || route === '/shop' || route === '/shop/') return null;
  return (
    <>
      <Script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js" strategy="beforeInteractive" />
      <Script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js" strategy="beforeInteractive" />
      <Script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-storage-compat.js" strategy="beforeInteractive" />
      <Script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js" strategy="beforeInteractive" />
    </>
  );
}
