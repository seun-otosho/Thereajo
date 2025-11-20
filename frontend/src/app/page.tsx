'use client';

import ClientApp from '@/components/ClientApp';
import { usePathname } from 'next/navigation';

export default function Home() {
  const pathname = usePathname();
  
  return <ClientApp initialPath={pathname || '/'} />;
}
