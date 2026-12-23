import type { Metadata } from 'next';
import React from 'react';
import '../styles/globals.css';
import '../index.css';

export const metadata: Metadata = {
  title: 'FDE 效能工作台 · 团队驾驶舱',
  description:
    '面向前线部署工程师 (FDE) 团队的 2.5D 实时态势驾驶舱，可视化监控项目进度、成员负荷与瓶颈调度。',
  openGraph: {
    title: 'FDE 效能工作台 · 团队驾驶舱',
    description:
      '面向前线部署工程师 (FDE) 团队的 2.5D 实时态势驾驶舱，可视化监控项目进度、成员负荷与瓶颈调度。',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-background-secondary-default text-text-primary antialiased selection:bg-accent-600/15 selection:text-accent-700">
        {children}
      </body>
    </html>
  );
}
