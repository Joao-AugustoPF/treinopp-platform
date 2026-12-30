BEGIN;
CREATE TABLE wa_canais (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    waba_id text NOT NULL CHECK (waba_id ~ '^[1-9][0-9]{0,29}$'),
    phone_number_id text NOT NULL CHECK (phone_number_id ~ '^[1-9][0-9]{0,29}$'),
    telefone text NOT NULL,
    token_enc bytea,
    ativo boolean NOT NULL DEFAULT true,
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,phone_number_id),
    CHECK (ativo = (token_enc IS NOT NULL))
);
CREATE UNIQUE INDEX wa_canal_ativo_academia ON wa_canais(academia_id) WHERE ativo;
CREATE UNIQUE INDEX wa_canal_ativo_numero ON wa_canais(phone_number_id) WHERE ativo;

CREATE TABLE wa_conversas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    canal_id bigint NOT NULL,
    telefone text NOT NULL CHECK (telefone ~ '^[+][1-9][0-9]{9,14}$'),
    aluno_id bigint,
    responsavel_id bigint,
    estado text NOT NULL DEFAULT 'aberta' CHECK (estado IN ('aberta','encerrada')),
    ultima_entrada timestamptz,
    encerrada_em timestamptz,
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,canal_id,id),
    UNIQUE (academia_id,canal_id,telefone),
    FOREIGN KEY (academia_id,canal_id) REFERENCES wa_canais(academia_id,id),
    FOREIGN KEY (academia_id,aluno_id) REFERENCES alunos(academia_id,id),
    FOREIGN KEY (academia_id,responsavel_id) REFERENCES vinculos(academia_id,usuario_id),
    CHECK ((estado='encerrada') = (encerrada_em IS NOT NULL))
);
CREATE TABLE wa_mensagens (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    conversa_id bigint NOT NULL,
    canal_id bigint NOT NULL,
    provedor_id text,
    direcao text NOT NULL CHECK (direcao IN ('entrada','saida')),
    tipo text NOT NULL CHECK (tipo IN ('texto','imagem','audio','video','documento','outro','template')),
    conteudo text NOT NULL CHECK (length(conteudo) BETWEEN 1 AND 4096),
    autor_id bigint,
    chave text CHECK (length(chave) BETWEEN 1 AND 128),
    estado text NOT NULL CHECK (estado IN ('recebida','reservada','incerta','enviada','entregue','lida','falha')),
    ocorrida_em timestamptz NOT NULL,
    atualizada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,chave),
    UNIQUE (academia_id,canal_id,provedor_id),
    FOREIGN KEY (academia_id,canal_id,conversa_id) REFERENCES wa_conversas(academia_id,canal_id,id),
    FOREIGN KEY (academia_id,canal_id) REFERENCES wa_canais(academia_id,id),
    FOREIGN KEY (academia_id,autor_id) REFERENCES vinculos(academia_id,usuario_id),
    CHECK ((direcao='entrada' AND autor_id IS NULL AND chave IS NULL AND provedor_id IS NOT NULL AND estado='recebida')
        OR (direcao='saida' AND autor_id IS NOT NULL AND chave IS NOT NULL AND estado<>'recebida'))
);
CREATE INDEX wa_mensagens_conversa ON wa_mensagens(academia_id,conversa_id,ocorrida_em,id);
CREATE TABLE wa_opt_out (
    academia_id bigint NOT NULL,
    canal_id bigint NOT NULL,
    telefone text NOT NULL,
    ocorrido_em timestamptz NOT NULL,
    PRIMARY KEY (academia_id,canal_id,telefone),
    FOREIGN KEY (academia_id,canal_id) REFERENCES wa_canais(academia_id,id)
);
CREATE TABLE wa_statuses (
    academia_id bigint NOT NULL,
    canal_id bigint NOT NULL,
    provedor_id text NOT NULL CHECK (length(provedor_id) BETWEEN 1 AND 512),
    estado text NOT NULL CHECK (estado IN ('enviada','entregue','lida','falha')),
    PRIMARY KEY (academia_id,canal_id,provedor_id),
    FOREIGN KEY (academia_id,canal_id) REFERENCES wa_canais(academia_id,id)
);
COMMIT;

