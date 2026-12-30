export enum Status {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  PENDING = 'PENDING',
  BLOCKED = 'BLOCKED',
}

export interface IAluno {
  Id: string;
  Nome: string;
  Email: string;
  Telefone: string;
  DataNascimento: string;
  CPF: string;
  Endereco: {
    Logradouro: string;
    Numero: string;
    Complemento?: string;
    Bairro: string;
    Cidade: string;
    Estado: string;
    CEP: string;
  };
  Status: Status;
  TreinadorId?: string;
  FotoId?: number;
  MaxBookings: number;
  CreatedAt: string;
  UpdatedAt: string;
}

export interface IAlunoTableFilters {
  search: string;
  status: string;
}
