import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Story Video Dashboard",
  description: "Generate animated videos from stories and upload to YouTube."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji"'
        }}
      >
        {children}
      </body>
    </html>
  );
}

