import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Merrivil — анонимный чат",
  description: "Общение один на один со случайными собеседниками."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}
