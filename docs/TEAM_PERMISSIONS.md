# Sistema de Permissões Baseado em Teams (Appwrite)

Este documento descreve o sistema de permissões baseado em teams do Appwrite implementado no projeto.

## Visão Geral

O sistema utiliza os teams do Appwrite para gerenciar permissões de usuários em diferentes academias (unidades). Cada usuário pode ter diferentes roles em diferentes teams, permitindo controle granular de acesso.

## Roles Disponíveis

O sistema suporta as seguintes roles (todas em maiúsculo):

- **OWNER**: Administrador completo da academia
- **TRAINER**: Treinador com permissões de gerenciamento de aulas e alunos
- **SUPPORT**: Suporte técnico com permissões limitadas
- **MEMBER**: Membro básico (aluno)

### Mapeamento de Roles do Appwrite

As roles do Appwrite são mapeadas automaticamente:

| Appwrite Role | Sistema Role |
| ------------- | ------------ |
| `owner`       | `OWNER`      |
| `admin`       | `OWNER`      |
| `trainer`     | `TRAINER`    |
| `support`     | `SUPPORT`    |
| `member`      | `MEMBER`     |

## Componentes Principais

### 1. TeamBasedGuard

Componente de proteção que verifica permissões baseadas em teams.

```tsx
import { TeamBasedGuard } from 'src/auth/guard/team-based-guard';

<TeamBasedGuard acceptRoles={['OWNER', 'SUPPORT']} requiredTeamId="team-id-opcional" hasContent>
  <ConteudoProtegido />
</TeamBasedGuard>;
```

**Props:**

- `acceptRoles`: Array de roles permitidas
- `requiredTeamId`: ID específico do team (opcional)
- `hasContent`: Se deve mostrar conteúdo de erro ou apenas bloquear
- `children`: Conteúdo a ser protegido

### 2. useTeams Hook

Hook principal para gerenciar teams e permissões.

```tsx
import { useTeams } from 'src/hooks/use-teams';

const { teams, permissions, isLoading } = useTeams(userId);

// Verificar roles específicas
const isOwner = permissions.isOwner(teamId);
const isTrainer = permissions.isTrainer(teamId);
const isSupport = permissions.isSupport(teamId);
const isMember = permissions.isMember(teamId);

// Verificar múltiplas roles
const hasAccess = permissions.hasAnyRole(['OWNER', 'SUPPORT'], teamId);
```

### 3. useTeamPermissions Hook

Hook simplificado para verificar permissões no workspace atual.

```tsx
import { useTeamPermissions } from 'src/hooks/use-team-permissions';

const {
  teams,
  currentWorkspaceId,
  hasPermissionInCurrentWorkspace,
  isOwnerInCurrentWorkspace,
  isTrainerInCurrentWorkspace,
  isSupportInCurrentWorkspace,
  isMemberInCurrentWorkspace,
} = useTeamPermissions();

// Verificar permissões no workspace atual
const canManageUsers = hasPermissionInCurrentWorkspace(['OWNER', 'SUPPORT']);
```

## Exemplos de Uso

### 1. Proteção de Páginas

```tsx
// Página acessível apenas para OWNER e SUPPORT
export default function TrainerListPage() {
  return (
    <TeamBasedGuard acceptRoles={['OWNER', 'SUPPORT']} hasContent>
      <TrainerListView />
    </TeamBasedGuard>
  );
}
```

### 2. Verificação Condicional em Componentes

```tsx
function TrainerCard({ trainer }) {
  const { isOwnerInCurrentWorkspace, hasPermissionInCurrentWorkspace } = useTeamPermissions();

  return (
    <Card>
      <CardContent>
        <Typography>{trainer.name}</Typography>

        {/* Botões condicionais */}
        {isOwnerInCurrentWorkspace() && <Button onClick={handleEdit}>Editar</Button>}

        {hasPermissionInCurrentWorkspace(['OWNER', 'TRAINER']) && (
          <Button onClick={handleSchedule}>Agendar Aula</Button>
        )}
      </CardContent>
    </Card>
  );
}
```

### 3. Verificação de Team Específico

```tsx
// Verificar permissões em um team específico
function AcademiaDetails({ academiaId }) {
  return (
    <TeamBasedGuard acceptRoles={['OWNER', 'TRAINER']} requiredTeamId={academiaId} hasContent>
      <AcademiaDetailsContent />
    </TeamBasedGuard>
  );
}
```

## Migração do RoleBasedGuard

### Antes (RoleBasedGuard)

```tsx
<RoleBasedGuard acceptRoles={['admin', 'user']}>
  <Content />
</RoleBasedGuard>
```

### Depois (TeamBasedGuard)

```tsx
<TeamBasedGuard acceptRoles={['OWNER', 'MEMBER']}>
  <Content />
</TeamBasedGuard>
```

## Benefícios

1. **Controle Granular**: Permissões específicas por academia
2. **Flexibilidade**: Usuário pode ter diferentes roles em diferentes academias
3. **Segurança**: Verificação baseada em teams do Appwrite
4. **Escalabilidade**: Fácil adição de novas academias
5. **Consistência**: Sistema unificado de permissões

## Estrutura de Dados

### TeamWithRoles Interface

```typescript
interface TeamWithRoles {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  total: number;
  prefs: any;
  userRole: string[]; // Array de roles do usuário neste team
  logo?: string;
}
```

### UserPermissions Interface

```typescript
interface UserPermissions {
  teams: TeamWithRoles[];
  hasRole: (role: string, teamId?: string) => boolean;
  hasAnyRole: (roles: string[], teamId?: string) => boolean;
  getTeamRoles: (teamId: string) => string[];
  isOwner: (teamId?: string) => boolean;
  isTrainer: (teamId?: string) => boolean;
  isSupport: (teamId?: string) => boolean;
  isMember: (teamId?: string) => boolean;
}
```

## Considerações de Segurança

1. **Sempre verificar permissões no servidor**: As verificações no frontend são apenas para UX
2. **Usar TeamBasedGuard em todas as páginas protegidas**
3. **Validar teamId quando necessário**: Use `requiredTeamId` para verificações específicas
4. **Logs de auditoria**: Considere implementar logs para ações sensíveis

## Troubleshooting

### Problema: Usuário não consegue acessar página

1. Verificar se o usuário está logado
2. Verificar se o usuário tem a role necessária no team correto
3. Verificar se o `currentWorkspaceId` está definido corretamente

### Problema: Permissões não estão sendo aplicadas

1. Verificar se o `useTeams` está sendo chamado com o `userId` correto
2. Verificar se as roles estão sendo mapeadas corretamente do Appwrite
3. Verificar se o `TeamBasedGuard` está configurado corretamente

### Problema: Performance lenta

1. Verificar se o `useSWR` está configurado corretamente
2. Considerar implementar cache de permissões
3. Verificar se não há múltiplas chamadas desnecessárias para `getTeams`
