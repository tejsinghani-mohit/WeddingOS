import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata={title:"WeddingOS · Wedding Management",description:"A calm command centre for the wedding."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
