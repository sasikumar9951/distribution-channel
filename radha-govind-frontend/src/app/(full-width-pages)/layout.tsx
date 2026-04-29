export default function FullWidthPageLayout({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return <div className="min-h-screen overflow-y-auto overflow-x-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 dark:scrollbar-thumb-gray-600 dark:scrollbar-track-gray-800">{children}</div>;
}
