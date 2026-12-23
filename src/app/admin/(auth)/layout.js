import { Wordmark } from '@/components/site/Wordmark';
import { getSettings } from '@/lib/settings';

export default async function AuthLayout({ children }) {
  const { general } = await getSettings();
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12">
      <div className="w-full max-w-md"><Wordmark name={general.siteName} logoUrl={general.logoUrl} /><div className="mt-8 border border-line bg-coal p-7 sm:p-9">{children}</div></div>
    </main>
  );
}
