import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pipedream Component Playground",
  description: "Postman, but the request is a Pipedream component.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
