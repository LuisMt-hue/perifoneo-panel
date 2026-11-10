import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity01Icon,
  Alert02Icon,
  InformationCircleIcon,
  Loading03Icon,
  LockPasswordIcon,
  Mail01Icon,
} from "@hugeicons/core-free-icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { useLogin } from "./hooks/useLogin"

/** Pantalla de inicio de sesión (credenciales de Traccar). */
export function LoginPage() {
  const { email, setEmail, password, setPassword, loading, error, sesionExpirada, handleSubmit } = useLogin()

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <HugeiconsIcon icon={Activity01Icon} className="size-5" />
          </div>
          <CardTitle className="text-lg">Perifoneo Tacna</CardTitle>
          <CardDescription>Panel de supervisión y auditoría satelital (Traccar)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              {sesionExpirada && (
                <Alert>
                  <HugeiconsIcon icon={InformationCircleIcon} />
                  <AlertDescription>Tu sesión de Traccar ha expirado. Ingresa nuevamente.</AlertDescription>
                </Alert>
              )}

              <Field>
                <FieldLabel htmlFor="login-email">Correo institucional / Traccar</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <HugeiconsIcon icon={Mail01Icon} />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="login-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@tacna.gob.pe"
                    disabled={loading}
                  />
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="login-password">Contraseña</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <HugeiconsIcon icon={LockPasswordIcon} />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                  />
                </InputGroup>
              </Field>

              {error && (
                <Alert variant="destructive">
                  <HugeiconsIcon icon={Alert02Icon} />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" size="lg" disabled={loading} className="w-full">
                {loading && <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />}
                {loading ? "Iniciando sesión..." : "Ingresar al panel"}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export default LoginPage
