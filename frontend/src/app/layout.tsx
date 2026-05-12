import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import GlobalCallListener from '@/components/GlobalCallListener';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'HanerAI — Smart Scheduling',
  description: 'Book meetings effortlessly with HanerAI',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-navy min-h-screen`}>
        <GlobalCallListener />
        {children}
      </body>
    </html>
  );
}
