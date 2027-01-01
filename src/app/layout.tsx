import type { Metadata } from 'next';
import '@/index.css';

export const metadata: Metadata = {
  title: 'Archives - Personal Watch, Games & Music Catalog',
  description: 'Modular personal archive hub for movies, TV series, video games, and music.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-slate-950 text-slate-100 min-h-screen font-sans selection:bg-amber-500 selection:text-slate-950" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
