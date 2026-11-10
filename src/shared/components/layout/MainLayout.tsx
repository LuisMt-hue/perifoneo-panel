import { Outlet } from "react-router-dom"
import { AppHeader } from "./AppHeader"

/** Layout principal: header fijo arriba y contenido que ocupa el alto restante. */
export function MainLayout() {
  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background text-foreground">
      <AppHeader />
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  )
}

export default MainLayout
