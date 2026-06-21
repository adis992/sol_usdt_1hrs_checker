import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'SOL/USDT • AI Trading Terminal',
  description: 'Institucionalni SOL/USDT AI analitički terminal',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bs">
      <body>{children}</body>
    </html>
  );
}
