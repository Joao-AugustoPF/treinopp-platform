export type PlanoGrade = {
  Id: string;
  Nome: string;
  Valor: number;
  Duracao: number;
  Ativo: boolean;
  Condicoes: string;
};

export type FormPlano = Omit<PlanoGrade, 'Id'>;
