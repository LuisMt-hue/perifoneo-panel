import { useState } from "react"
import { NavLink, useLocation } from "react-router-dom"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity01Icon,
  ComputerIcon,
  File02Icon,
  Logout01Icon,
  MapsLocation01Icon,
  Menu01Icon,
  Moon02Icon,
  SmartPhone01Icon,
  Sun03Icon,
  Time04Icon,
  UserIcon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { useAuth } from "@/shared/context/AuthContext"
import { useTheme, type Theme } from "@/shared/context/ThemeContext"

const NAV_ITEMS = [
  { to: "/", label: "En vivo", icon: MapsLocation01Icon, end: true },
  { to: "/historial", label: "Historial", icon: Time04Icon, end: false },
  { to: "/devices", label: "Dispositivos", icon: SmartPhone01Icon, end: false },
  { to: "/reportes", label: "Reportes", icon: File02Icon, end: false },
] as const

/** Barra superior fija: logo, navegación (Sheet en móvil) y menú de usuario con tema y salida. */
export function AppHeader() {
  const { pathname } = useLocation()
  const { logout, user } = useAuth()
  const { theme, setTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)

  const isActive = (to: string, end: boolean) => (end ? pathname === to : pathname.startsWith(to))

  return (
    <header className="relative z-40 h-12 shrink-0 border-b bg-background">
      {/* Izquierda (fuera del flujo): botón de menú en móvil + logo */}
      <div className="absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 sm:left-4">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMenuOpen(true)} aria-label="Abrir menú">
          <HugeiconsIcon icon={Menu01Icon} />
        </Button>
        <NavLink to="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HugeiconsIcon icon={Activity01Icon} className="size-4" />
          </span>
          <span className="hidden lg:inline">Perifoneo Tacna</span>
        </NavLink>
      </div>

      {/* Centro real respecto al ancho del header */}
      <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-xl bg-muted/60 p-1 md:flex">
        {NAV_ITEMS.map(({ to, label, icon, end }) => {
          const active = isActive(to, end)
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors",
                active
                  ? "bg-background text-foreground shadow-xs ring-1 ring-border"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
              )}
            >
              <HugeiconsIcon icon={icon} className={cn("size-3.5", active && "text-primary")} />
              {label}
            </NavLink>
          )
        })}
      </nav>

      {/* Derecha (fuera del flujo): menú de usuario */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 sm:right-4">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" className="gap-2" aria-label="Menú de usuario" />}>
            <HugeiconsIcon icon={UserIcon} />
            <span className="hidden max-w-40 truncate lg:inline">{user?.nombre || user?.email || "Usuario"}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Tema</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
              <DropdownMenuRadioItem value="light">
                <HugeiconsIcon icon={Sun03Icon} /> Claro
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                <HugeiconsIcon icon={Moon02Icon} /> Oscuro
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <HugeiconsIcon icon={ComputerIcon} /> Sistema
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={logout}>
              <HugeiconsIcon icon={Logout01Icon} /> Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-64">
          <SheetHeader>
            <SheetTitle>Perifoneo Tacna</SheetTitle>
          </SheetHeader>
          <nav className="flex flex-col gap-1 px-3">
            {NAV_ITEMS.map(({ to, label, icon, end }) => (
              <Button
                key={to}
                variant={isActive(to, end) ? "secondary" : "ghost"}
                className="justify-start"
                render={<NavLink to={to} end={end} onClick={() => setMenuOpen(false)} />}
              >
                <HugeiconsIcon icon={icon} />
                {label}
              </Button>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </header>
  )
}
