import type { ReactNode } from 'react'
import { getLocale } from 'next-intl/server'
import { fontVariables } from "@/lib/fonts";
import './globals.css'

export default async function RootLayout({ children }: { children: ReactNode }) {
    const locale = await getLocale()
    const dir = locale === 'ar' ? 'rtl' : 'ltr'

    return (
        <html
            lang={locale}
            dir={dir}
            suppressHydrationWarning // to prevent hidration warning due to the dir change from ar to en or oppisite(while using next-intl)
            className={fontVariables}
        >
            <body>{children}</body>
        </html>
    )
}
