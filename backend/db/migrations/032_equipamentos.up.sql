BEGIN;
ALTER TABLE equipamentos_treino
    ADD COLUMN tipo text CHECK (tipo IN ('Anilha', 'Banco', 'Barra', 'Barra fixa', 'Barras paralelas', 'Bastão', 'Bicicleta', 'Bola medicinal', 'Bola suíça', 'Cadeira', 'Caixote', 'Corda naval', 'Disco deslizante', 'Elástico', 'Fitas de suspensão', 'Halter', 'Kettlebell', 'Landmine', 'Máquina', 'Mochila', 'Parede', 'Polia', 'Poste ou bastão de apoio', 'Rack de agachamento', 'Rolo de punho', 'Rolo miofascial', 'Toalha', 'Trenó')),
    ADD COLUMN imagem text CHECK (imagem IN ('halter', 'banco', 'barra', 'kettlebell', 'anilha', 'bola'));
COMMIT;
