import { Header } from './header'
import { Sidebar } from './sidebar'

interface MainLayoutProps {
  children: React.ReactNode
}

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <>
      <Header />
      <Sidebar />
      <main className="pt-16 pe-64 min-h-screen bg-background p-6">
        <div className="mx-auto">{children}</div>
      </main>
    </>
  )
}
