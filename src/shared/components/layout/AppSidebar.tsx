import { NavLink, useLocation } from "react-router-dom"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity01Icon,
  ComputerIcon,
  File02Icon,
  Logout01Icon,
  MapsLocation01Icon,
  Moon02Icon,
  SmartPhone01Icon,
  Sun03Icon,
  Time04Icon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons"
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
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { useAuth } from "@/shared/context/AuthContext"
import { useTheme, type Theme } from "@/shared/context/ThemeContext"

const NAV_ITEMS = [
  { to: "/", label: "En vivo", icon: MapsLocation01Icon, end: true },
  { to: "/devices", label: "Dispositivos", icon: SmartPhone01Icon, end: false },
  { to: "/historial", label: "Historial", icon: Time04Icon, end: false },
  { to: "/reportes", label: "Reportes", icon: File02Icon, end: false },
] as const

/** Barra lateral principal (shadcn Sidebar): navegación, tema y cierre de sesión. */
export function AppSidebar() {
  const { pathname } = useLocation()
  const { logout, user } = useAuth()
  const { theme, setTheme } = useTheme()
  const { isMobile, setOpenMobile } = useSidebar()

  const isActive = (to: string, end: boolean) => (end ? pathname === to : pathname.startsWith(to))

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<NavLink to="/" />} tooltip="Perifoneo Tacna">
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <HugeiconsIcon icon={Activity01Icon} className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate font-semibold">Perifoneo Tacna</span>
                <span className="truncate text-2xs text-muted-foreground">Panel de supervisión</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map(({ to, label, icon, end }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    render={<NavLink to={to} end={end} onClick={() => isMobile && setOpenMobile(false)} />}
                    isActive={isActive(to, end)}
                    tooltip={label}
                  >
                    <HugeiconsIcon icon={icon} />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" tooltip="Cuenta" />}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-muted text-xs font-semibold">
                  {(user?.nombre || user?.email || "U").charAt(0).toUpperCase()}
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-medium">{user?.nombre || "Usuario"}</span>
                  <span className="truncate text-2xs text-muted-foreground">{user?.email}</span>
                </div>
                <HugeiconsIcon icon={UnfoldMoreIcon} className="ml-auto size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? "top" : "right"} align="end" className="min-w-52">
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
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
