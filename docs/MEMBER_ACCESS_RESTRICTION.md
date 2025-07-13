# Restrição de Acesso para Usuários MEMBER

Este documento descreve a implementação da restrição de acesso para usuários que possuem apenas a role `MEMBER` no sistema.

## Visão Geral

O sistema agora impede que usuários que possuem **apenas** a role `MEMBER` (sem outras roles como `OWNER`, `TRAINER` ou `SUPPORT`) façam login no sistema administrativo. Isso é implementado no `AuthProvider` durante a verificação de sessão.

## Como Funciona

### 1. Verificação de Permissões

Durante o processo de login/verificação de sessão, o sistema:

1. **Obtém a sessão do Appwrite**
2. **Busca os dados do usuário** via API
3. **Verifica as permissões** em todos os teams do usuário
4. **Permite ou nega acesso** baseado nas roles encontradas

### 2. Lógica de Verificação

```typescript
// Verifica se o usuário tem pelo menos uma role diferente de MEMBER
const hasHigherRole = userRoles.some((role) => role !== 'MEMBER');

if (hasHigherRole) {
  // Permite acesso - usuário tem role superior
  return true;
} else {
  // Nega acesso - usuário só tem role MEMBER
  return false;
}
```

### 3. Roles Permitidas

| Role      | Acesso Permitido | Descrição              |
| --------- | ---------------- | ---------------------- |
| `OWNER`   | ✅ Sim           | Administrador completo |
| `TRAINER` | ✅ Sim           | Treinador              |
| `SUPPORT` | ✅ Sim           | Suporte técnico        |
| `MEMBER`  | ❌ Não           | Membro/aluno (apenas)  |

**Nota**: Se um usuário tem `MEMBER` + qualquer outra role (ex: `MEMBER` + `TRAINER`), o acesso é permitido.

## Implementação Técnica

### Arquivos Modificados

1. **`src/auth/context/jwt/auth-provider.tsx`**

   - Adicionada função `checkUserPermissions()`
   - Integrada verificação no `checkUserSession()`
   - Redirecionamento automático para página de erro

2. **`src/app/(public)/insufficient-permissions/page.tsx`**
   - Nova página informativa
   - Limpeza automática de sessão
   - Botão para voltar ao login

### Fluxo de Verificação

```mermaid
graph TD
    A[Usuário faz login] --> B[Verifica sessão Appwrite]
    B --> C{Sessão válida?}
    C -->|Não| D[Redireciona para login]
    C -->|Sim| E[Busca dados do usuário]
    E --> F[Verifica permissões em todos os teams]
    F --> G{Tem role superior a MEMBER?}
    G -->|Sim| H[Permite acesso ao sistema]
    G -->|Não| I[Limpa sessão]
    I --> J[Redireciona para página de erro]
```

## Comportamento do Sistema

### Cenários de Acesso

#### ✅ **Acesso Permitido**

- Usuário com role `OWNER` em qualquer team
- Usuário com role `TRAINER` em qualquer team
- Usuário com role `SUPPORT` em qualquer team
- Usuário com múltiplas roles incluindo `MEMBER` + outras

#### ❌ **Acesso Negado**

- Usuário com **apenas** role `MEMBER` em todos os teams
- Usuário sem membership em nenhum team
- Usuário com roles inválidas ou não reconhecidas

### Mensagens de Log

O sistema registra logs informativos:

```javascript
// Acesso permitido
console.log(`User has valid permissions in team ${team.name}:`, userRoles);

// Acesso negado
console.log('User has insufficient permissions - only MEMBER role or no teams');
console.warn('User has insufficient permissions (only MEMBER role)');
```

## Página de Erro

### URL: `/insufficient-permissions`

A página de erro inclui:

- **Título**: "Acesso Restrito"
- **Mensagem explicativa**: Orienta o usuário a contatar o administrador
- **Ilustração**: Ícone de acesso negado
- **Botão**: "Voltar ao Login" para redirecionar

### Limpeza Automática

A página automaticamente:

- Remove tokens JWT do sessionStorage
- Remove tokens JWT do localStorage
- Redireciona para `/auth/login` quando solicitado

## Configuração e Personalização

### Modificar Roles Permitidas

Para alterar quais roles têm acesso, modifique a função `checkUserPermissions()`:

```typescript
// Exemplo: Permitir apenas OWNER e TRAINER
const allowedRoles = ['OWNER', 'TRAINER'];
const hasValidRole = userRoles.some((role) => allowedRoles.includes(role));
```

### Adicionar Novas Roles

Para adicionar novas roles, atualize o mapeamento:

```typescript
const mapAppwriteRole = (appwriteRole: string): string => {
  const role = appwriteRole.toLowerCase();
  switch (role) {
    case 'owner':
      return 'OWNER';
    case 'trainer':
      return 'TRAINER';
    case 'support':
      return 'SUPPORT';
    case 'member':
      return 'MEMBER';
    case 'newrole': // Nova role
      return 'NEWROLE';
    default:
      return appwriteRole.toUpperCase();
  }
};
```

## Considerações de Segurança

### 1. Verificação no Frontend e Backend

- **Frontend**: Para UX (redirecionamento automático)
- **Backend**: Sempre implementar verificações equivalentes nas APIs

### 2. Cache de Permissões

- As verificações são feitas a cada login/verificação de sessão
- Considere implementar cache se necessário para performance

### 3. Logs de Auditoria

- Todas as tentativas de acesso são logadas
- Monitore logs para detectar tentativas de acesso não autorizado

### 4. Fallback de Segurança

- Se a verificação falhar, o acesso é negado por padrão
- Usuários são redirecionados para página de erro

## Troubleshooting

### Problema: Usuário legítimo sendo bloqueado

1. Verificar se o usuário tem a role correta no Appwrite
2. Verificar se o mapeamento de roles está correto
3. Verificar logs do console para detalhes

### Problema: Usuário MEMBER conseguindo acessar

1. Verificar se a verificação está sendo executada
2. Verificar se o usuário não tem outras roles
3. Verificar se não há cache interferindo

### Problema: Performance lenta

1. Verificar se não há múltiplas chamadas desnecessárias
2. Considerar implementar cache de permissões
3. Otimizar consultas aos teams do Appwrite

## Benefícios

1. **Segurança**: Impede acesso não autorizado ao sistema administrativo
2. **Clareza**: Usuários sabem exatamente por que não conseguem acessar
3. **Flexibilidade**: Fácil de configurar e modificar
4. **Auditoria**: Logs detalhados para monitoramento
5. **UX**: Redirecionamento automático e mensagens claras
