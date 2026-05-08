import { ModernSidebar } from './modern-sidebar'
import { ModernHeader } from './modern-header'

export function ModernLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <ModernSidebar />
      <div className="flex flex-col lg:mr-64">
        <ModernHeader />
        <main className="flex-1 overflow-auto">
          <div className="p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
