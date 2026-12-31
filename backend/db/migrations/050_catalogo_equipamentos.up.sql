BEGIN;

-- A lista de modelos é compartilhada. O inventário continua pertencendo a cada academia.
CREATE TABLE catalogo_equipamentos (
    codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z0-9-]{1,48}$'),
    nome text NOT NULL UNIQUE,
    categoria text NOT NULL,
    tipo text,
    apelidos text[] NOT NULL,
    ordem integer GENERATED ALWAYS AS IDENTITY,
    movimentos text[]
);

-- NULL usa o tipo geral do MoveKit. Uma lista vazia deixa o modelo sem recomendações.
INSERT INTO catalogo_equipamentos (codigo, nome, categoria, tipo, apelidos, movimentos) VALUES

    -- Pesos livres
    ('halteres', 'Halteres', 'Pesos livres', 'Halter', ARRAY['Halteres de 2 a 20 kg','halter','dumbbell','pesos de mão'], NULL),
    ('barra-olimpica', 'Barra olímpica', 'Pesos livres', 'Barra', ARRAY['barra reta','barra longa','barbell'], NULL),
    ('anilhas', 'Anilhas', 'Pesos livres', 'Anilha', ARRAY['anilhas emborrachadas','anilha','discos','plates'], NULL),
    ('kettlebell', 'Kettlebell', 'Pesos livres', 'Kettlebell', ARRAY['kettlebell de 8 kg','peso russo','kettle bell'], NULL),
    ('barra-w', 'Barra W', 'Pesos livres', 'Barra', ARRAY['barra EZ','barra curvada','barra z'], ARRAY['145','146','478','606']),
    ('barra-h', 'Barra H', 'Pesos livres', 'Barra', ARRAY['barra romana','barra neutra','barra de tríceps'], ARRAY[]::text[]),
    ('barra-hexagonal', 'Barra hexagonal', 'Pesos livres', 'Barra', ARRAY['trap bar','hex bar','barra de levantamento terra'], ARRAY['395','396','554']),
    ('barra-curta', 'Barra curta', 'Pesos livres', 'Barra', ARRAY['barra de rosca','barra reta curta'], ARRAY['23','25','435']),
    ('barra-safety', 'Barra de agachamento safety', 'Pesos livres', 'Barra', ARRAY['safety squat bar','SSB','barra de segurança'], ARRAY[]::text[]),
    ('barra-multi', 'Barra multipegada', 'Pesos livres', 'Barra', ARRAY['swiss bar','barra suíça','football bar'], ARRAY[]::text[]),
    ('barra-fixa-peso', 'Barra com peso fixo', 'Pesos livres', 'Barra', ARRAY['barra montada','barras montadas','barra pronta'], ARRAY['23','25','34','43']),
    ('halter-ajustavel', 'Halter ajustável', 'Pesos livres', 'Halter', ARRAY['halter regulável','dumbbell ajustável'], NULL),
    ('halter-hexagonal', 'Halter hexagonal', 'Pesos livres', 'Halter', ARRAY['dumbbell hexagonal','halter sextavado'], NULL),
    ('bumper', 'Anilhas bumper', 'Pesos livres', 'Anilha', ARRAY['bumper plate','anilha olímpica'], NULL),
    ('landmine', 'Landmine', 'Pesos livres', 'Landmine', ARRAY['suporte de barra T','base articulada'], NULL),
    ('caneleira', 'Caneleiras com peso', 'Pesos livres', NULL, ARRAY['tornozeleira com carga','peso de perna','caneleira de peso'], ARRAY[]::text[]),

    -- Pernas e glúteos
    ('leg-45', 'Leg press 45°', 'Pernas e glúteos', 'Máquina', ARRAY['leg press inclinado','leg 45','legpress 45'], ARRAY['184','361','581','616']),
    ('leg-horizontal', 'Leg press horizontal', 'Pernas e glúteos', 'Máquina', ARRAY['leg press sentado','leg 90 sentado','legpress horizontal'], ARRAY['291','312']),
    ('leg-vertical', 'Leg press vertical', 'Pernas e glúteos', 'Máquina', ARRAY['leg press 90°','leg 90','legpress vertical'], ARRAY[]::text[]),
    ('extensora', 'Cadeira extensora', 'Pernas e glúteos', 'Máquina', ARRAY['extensora','leg extension','extensão de joelhos'], ARRAY['183','188']),
    ('flexora', 'Cadeira flexora', 'Pernas e glúteos', 'Máquina', ARRAY['flexora sentada','seated leg curl'], ARRAY['348']),
    ('mesa-flexora', 'Mesa flexora', 'Pernas e glúteos', 'Máquina', ARRAY['flexora deitada','flexora horizontal','lying leg curl'], ARRAY['306']),
    ('flexora-em-pe', 'Flexora em pé', 'Pernas e glúteos', 'Máquina', ARRAY['flexora vertical','flexora unilateral','standing leg curl'], ARRAY[]::text[]),
    ('abdutora', 'Cadeira abdutora', 'Pernas e glúteos', 'Máquina', ARRAY['abdutora','abdução de quadril','hip abduction'], ARRAY['309']),
    ('adutora', 'Cadeira adutora', 'Pernas e glúteos', 'Máquina', ARRAY['adutora','adução de quadril','hip adduction'], ARRAY['310']),
    ('adutora-dupla', 'Adutora e abdutora', 'Pernas e glúteos', 'Máquina', ARRAY['cadeira conjugada','abdução e adução','adutor abdutor'], ARRAY['309','310']),
    ('hack', 'Agachamento hack', 'Pernas e glúteos', 'Máquina', ARRAY['hack squat','hack machine','hack 45°'], ARRAY['308','336']),
    ('pendulo', 'Agachamento pêndulo', 'Pernas e glúteos', 'Máquina', ARRAY['pendulum squat','hack pendular','V squat'], ARRAY['328']),
    ('belt-squat', 'Belt squat', 'Pernas e glúteos', 'Máquina', ARRAY['agachamento com cinturão','agachamento com cinto'], ARRAY['227']),
    ('sissy', 'Banco sissy squat', 'Pernas e glúteos', 'Máquina', ARRAY['agachamento sissy','sissy squat'], ARRAY['503','364']),
    ('pelvica', 'Elevação pélvica na máquina', 'Pernas e glúteos', 'Máquina', ARRAY['hip thrust','glute drive','máquina de elevação pélvica'], ARRAY['311']),
    ('gluteo', 'Glúteo máquina', 'Pernas e glúteos', 'Máquina', ARRAY['coice','glute kickback','glúteo articulado'], ARRAY['281']),
    ('multi-hip', 'Multi hip', 'Pernas e glúteos', 'Máquina', ARRAY['quadril quatro apoios','quadril 4 em 1','máquina de quadril'], ARRAY[]::text[]),
    ('gemeos-sentado', 'Panturrilha sentada', 'Pernas e glúteos', 'Máquina', ARRAY['burrinho sentado','gêmeos sentado','soleo','seated calf raise'], ARRAY['617','679']),
    ('gemeos-em-pe', 'Panturrilha em pé', 'Pernas e glúteos', 'Máquina', ARRAY['gêmeos em pé','standing calf raise','panturrilha vertical'], ARRAY['383','629']),
    ('gemeos-horizontal', 'Panturrilha horizontal', 'Pernas e glúteos', 'Máquina', ARRAY['gêmeos horizontal','calf press'], ARRAY['701']),
    ('nordico', 'Banco para flexão nórdica', 'Pernas e glúteos', 'Banco', ARRAY['nordic curl','flexora nórdica'], ARRAY['605','324']),
    ('stiff', 'Stiff articulado', 'Pernas e glúteos', 'Máquina', ARRAY['levantamento terra articulado','romanian deadlift'], ARRAY['615']),

    -- Peito e ombros
    ('supino', 'Supino máquina', 'Peito e ombros', 'Máquina', ARRAY['chest press','supino vertical','supino articulado','supino reto máquina'], ARRAY['180','607','614']),
    ('supino-inclinado', 'Supino inclinado articulado', 'Peito e ombros', 'Máquina', ARRAY['incline chest press','supino inclinado máquina'], ARRAY['292','613']),
    ('supino-declinado', 'Supino declinado articulado', 'Peito e ombros', 'Máquina', ARRAY['decline chest press','supino inferior máquina'], ARRAY['259']),
    ('voador', 'Peck deck', 'Peito e ombros', 'Máquina', ARRAY['voador','pec deck','crucifixo máquina','peck fly','peitoral'], ARRAY['186']),
    ('voador-duplo', 'Voador e crucifixo inverso', 'Peito e ombros', 'Máquina', ARRAY['peck deck reversível','peito e deltoide posterior','pec deck duplo'], ARRAY['186','338','706']),
    ('desenvolvimento', 'Desenvolvimento de ombros', 'Peito e ombros', 'Máquina', ARRAY['shoulder press','desenvolvimento articulado','press militar máquina'], ARRAY['187','526']),
    ('elevacao-lateral', 'Elevação lateral na máquina', 'Peito e ombros', 'Máquina', ARRAY['lateral raise','deltoide lateral'], ARRAY['314','702','704']),
    ('inverso', 'Crucifixo inverso na máquina', 'Peito e ombros', 'Máquina', ARRAY['peck deck inverso','reverse fly','deltoide posterior'], ARRAY['338','706']),

    -- Costas e braços
    ('puxada-alta', 'Puxada alta', 'Costas e braços', 'Polia', ARRAY['puxador alto','lat pulldown','pulley frente','puxador vertical'], ARRAY['303','190','194','322','705','353','405']),
    ('remada-baixa', 'Remada baixa', 'Costas e braços', 'Polia', ARRAY['pulley baixo','remada sentada no cabo','seated cable row'], ARRAY['191','601','407','76']),
    ('remada', 'Remada articulada', 'Costas e braços', 'Máquina', ARRAY['remada máquina','remada convergente','seated row'], ARRAY['185','192','283','609']),
    ('remada-alta', 'Remada alta articulada', 'Costas e braços', 'Máquina', ARRAY['high row','remada dorsal alta'], ARRAY['282','608']),
    ('remada-t', 'Remada cavalinho com apoio', 'Costas e braços', 'Máquina', ARRAY['remada T','t-bar row','remada cavalete'], ARRAY['189','246']),
    ('pulldown', 'Puxada articulada', 'Costas e braços', 'Máquina', ARRAY['puxada convergente','lat pulldown articulado'], ARRAY['496']),
    ('pullover', 'Pullover máquina', 'Costas e braços', 'Máquina', ARRAY['pulôver','lat pullover'], ARRAY['313']),
    ('graviton', 'Graviton', 'Costas e braços', 'Máquina', ARRAY['barra fixa assistida','paralela assistida','gravíton','assisted chin dip'], ARRAY['307']),
    ('scott-maquina', 'Rosca Scott na máquina', 'Costas e braços', 'Máquina', ARRAY['bíceps máquina','preacher curl'], ARRAY['315']),
    ('triceps', 'Tríceps máquina', 'Costas e braços', 'Máquina', ARRAY['extensão de cotovelo','triceps extension'], ARRAY['316']),
    ('mergulho', 'Mergulho na máquina', 'Costas e braços', 'Máquina', ARRAY['tríceps sentado','paralela máquina','dip machine'], ARRAY['182']),

    -- Cabos e pegadores
    ('cabos', 'Estação de cabos', 'Cabos e pegadores', 'Polia', ARRAY['crossover','cross over','polia dupla','estação funcional','torre dupla'], NULL),
    ('polia', 'Polia ajustável', 'Cabos e pegadores', 'Polia', ARRAY['torre simples','polia alta e baixa','pulley regulável'], NULL),
    ('multiestacao', 'Estação multiexercícios', 'Cabos e pegadores', 'Polia', ARRAY['multiestação','multi gym','estação de musculação'], ARRAY['190','191']),
    ('corda', 'Corda de tríceps', 'Cabos e pegadores', 'Polia', ARRAY['puxador corda','corda dupla','rope'], ARRAY['239','73','240','241','74','600','76','79','549']),
    ('triangulo', 'Triângulo de remada', 'Cabos e pegadores', 'Polia', ARRAY['triângulo fechado','puxador triângulo','pegador neutro'], ARRAY['191','194']),
    ('puxador-reto', 'Puxador reto', 'Cabos e pegadores', 'Polia', ARRAY['barra reta para polia','barra curta de tríceps'], ARRAY['61','62','63','597','445','700','335']),
    ('puxador-longo', 'Barra de puxada aberta', 'Cabos e pegadores', 'Polia', ARRAY['barra longa de pulley','puxador dorsal','barra lat'], ARRAY['190','303','405','407']),
    ('puxador-v', 'Puxador V', 'Cabos e pegadores', 'Polia', ARRAY['barra V','tríceps V'], ARRAY['179']),
    ('manopla', 'Manopla individual', 'Cabos e pegadores', 'Polia', ARRAY['puxador D','estribo','alça de polia','pegador unilateral'], ARRAY['225','231','236','601','78','80','82','448','304','353','354']),
    ('tornozeleira', 'Tornozeleira para polia', 'Cabos e pegadores', 'Polia', ARRAY['caneleira de cabo','alça de tornozelo'], ARRAY['242','66','234','235','382']),
    ('pegador-neutro', 'Puxador neutro largo', 'Cabos e pegadores', 'Polia', ARRAY['barra paralela longa','puxador multipegada'], ARRAY['322','705']),

    -- Bancos e estruturas
    ('banco-regulavel', 'Banco regulável', 'Bancos e estruturas', 'Banco', ARRAY['banco ajustável','banco reclinável','banco multiangular'], ARRAY['208','19','22','27','28','32','435','44','58','64','69','245','89','91','92','109','110','111','112','113','459','462','120','122','123','128','130','133','156','164','168','169','321','519','529','377']),
    ('banco-reto', 'Banco reto', 'Bancos e estruturas', 'Banco', ARRAY['banco horizontal','flat bench','banco plano'], ARRAY['19','22','32','435','44','58','64','89','91','92','116','120','128','130','133','156','168','321','529']),
    ('banco-inclinado', 'Banco inclinado', 'Bancos e estruturas', 'Banco', ARRAY['incline bench'], ARRAY['27','28','69','245','109','110','111','112','113','459','462','164','377']),
    ('banco-declinado', 'Banco declinado', 'Bancos e estruturas', 'Banco', ARRAY['banco negativo','decline bench'], ARRAY['68','257','258','260','95','96','457','97']),
    ('banco-supino', 'Banco de supino reto', 'Bancos e estruturas', 'Banco', ARRAY['supino olímpico','supino livre','bench press'], ARRAY['19','22','295','333','403']),
    ('banco-supino-i', 'Banco de supino inclinado', 'Bancos e estruturas', 'Banco', ARRAY['supino inclinado livre'], ARRAY['27','28']),
    ('banco-supino-d', 'Banco de supino declinado', 'Bancos e estruturas', 'Banco', ARRAY['supino declinado livre'], ARRAY['257']),
    ('banco-scott', 'Banco Scott', 'Bancos e estruturas', 'Banco', ARRAY['rosca scott livre','preacher bench'], ARRAY['117','145','146','569']),
    ('banco-pelvica', 'Banco de elevação pélvica', 'Bancos e estruturas', 'Banco', ARRAY['banco hip thrust','hip bench'], ARRAY['210','221','99','108','271','163']),
    ('smith', 'Smith machine', 'Bancos e estruturas', 'Máquina', ARRAY['barra guiada','agachamento guiado','máquina smith','multipower','smith'], ARRAY['368','369','626','370','200','539','371','201','540','372','627','373','202','203']),
    ('rack', 'Rack de agachamento', 'Bancos e estruturas', 'Rack de agachamento', ARRAY['gaiola','power rack','squat rack','half rack'], ARRAY['17','33','38','27','28','519','131','152']),
    ('suporte', 'Suporte de agachamento', 'Bancos e estruturas', 'Rack de agachamento', ARRAY['cavalete de agachamento','squat stand'], ARRAY['38','17']),
    ('barra-fixa', 'Barra fixa', 'Bancos e estruturas', 'Barra fixa', ARRAY['pull up bar','barra de parede'], NULL),
    ('paralelas', 'Barras paralelas', 'Bancos e estruturas', 'Barras paralelas', ARRAY['paralela','dips'], NULL),
    ('torre', 'Torre de barra e paralelas', 'Bancos e estruturas', 'Barra fixa', ARRAY['power tower','estação de mergulho e abdominal'], ARRAY['85','150','682','197','323','406']),
    ('plataforma', 'Plataforma de levantamento', 'Bancos e estruturas', NULL, ARRAY['tablado','LPO','plataforma de peso livre'], ARRAY['429','29','31','35','24']),
    ('cadeira', 'Cadeira de apoio', 'Bancos e estruturas', 'Cadeira', ARRAY['cadeira'], NULL),

    -- Cardio
    ('esteira', 'Esteira ergométrica', 'Cardio', 'Máquina', ARRAY['esteira elétrica','esteira','treadmill','corrida','caminhada'], ARRAY['293','397','305','390']),
    ('esteira-curva', 'Esteira curva', 'Cardio', 'Máquina', ARRAY['esteira sem motor','air runner','esteira mecânica'], ARRAY['397','390']),
    ('bike', 'Bicicleta ergométrica vertical', 'Cardio', 'Bicicleta', ARRAY['bike vertical','bicicleta estacionária','bicicleta ergométrica'], NULL),
    ('bike-reclinada', 'Bicicleta horizontal', 'Cardio', 'Bicicleta', ARRAY['bike reclinada','recumbent bike'], ARRAY['251','252','254','384']),
    ('spinning', 'Bicicleta de spinning', 'Cardio', 'Bicicleta', ARRAY['spin bike','bike indoor','spinning'], ARRAY['251','252','253','254','289','294','384']),
    ('air-bike', 'Air bike', 'Cardio', 'Máquina', ARRAY['assault bike','bicicleta de ar','airbike'], ARRAY['209']),
    ('eliptico', 'Elíptico', 'Cardio', 'Máquina', ARRAY['transport','elliptical','simulador de caminhada'], ARRAY['273']),
    ('escada', 'Escada ergométrica', 'Cardio', 'Máquina', ARRAY['simulador de escada','stair climber','stepmill','escada infinita'], ARRAY['381']),
    ('remo', 'Remo ergométrico', 'Cardio', 'Máquina', ARRAY['remo seco','rowing machine','ergômetro de remo','rower'], ARRAY['340','341','342']),
    ('ski', 'SkiErg', 'Cardio', 'Máquina', ARRAY['ski erg','simulador de esqui'], ARRAY['365']),
    ('escalada', 'Simulador de escalada', 'Cardio', 'Máquina', ARRAY['vertical climber','versaclimber'], ARRAY['400']),
    ('arc', 'Arc trainer', 'Cardio', 'Máquina', ARRAY['elíptico de arco'], ARRAY['207']),

    -- Abdômen e lombar
    ('abdominal', 'Abdominal máquina', 'Abdômen e lombar', 'Máquina', ARRAY['abdominal sentado','abdominal crunch','abdominal articulado'], ARRAY['181']),
    ('rotacao', 'Rotação de tronco', 'Abdômen e lombar', 'Máquina', ARRAY['torso rotation','rotary torso'], ARRAY['527']),
    ('lombar', 'Extensora lombar', 'Abdômen e lombar', 'Máquina', ARRAY['lombar máquina','back extension'], ARRAY['502']),
    ('romano', 'Banco romano 45°', 'Abdômen e lombar', 'Banco', ARRAY['banco lombar','hiperextensão lombar','cadeira romana'], ARRAY['178','211','263','356','624']),
    ('ghd', 'Banco GHD', 'Abdômen e lombar', 'Banco', ARRAY['glute ham developer','ghd'], ARRAY['211']),
    ('reversa', 'Hiperextensão reversa', 'Abdômen e lombar', 'Banco', ARRAY['reverse hyper'], ARRAY['337']),
    ('banco-abdominal', 'Prancha abdominal declinada', 'Abdômen e lombar', 'Banco', ARRAY['banco abdominal','prancha de abdominal'], ARRAY['258','260','457']),
    ('roda', 'Roda abdominal', 'Abdômen e lombar', NULL, ARRAY['rolo abdominal','ab wheel','ab roller'], ARRAY[]::text[]),
    ('abmat', 'AbMat', 'Abdômen e lombar', NULL, ARRAY['almofada abdominal','ab mat'], ARRAY['576','567']),

    -- Funcional
    ('trx', 'Fitas de suspensão', 'Funcional', 'Fitas de suspensão', ARRAY['TRX','treinamento suspenso','suspension trainer'], NULL),
    ('caixa', 'Caixa pliométrica', 'Funcional', 'Caixote', ARRAY['box jump','caixote','plyo box'], NULL),
    ('step', 'Step de ginástica', 'Funcional', 'Caixote', ARRAY['step aeróbico','plataforma de step'], ARRAY['272','596','693']),
    ('naval', 'Corda naval', 'Funcional', 'Corda naval', ARRAY['battle rope','corda de batalha'], NULL),
    ('pular', 'Corda de pular', 'Funcional', NULL, ARRAY['corda de salto','jump rope','speed rope'], ARRAY['296']),
    ('argolas', 'Argolas olímpicas', 'Funcional', NULL, ARRAY['argolas de ginástica','rings'], ARRAY[]::text[]),
    ('treno', 'Trenó de força', 'Funcional', 'Trenó', ARRAY['sled','prowler','trenó'], NULL),
    ('medicinal', 'Bola medicinal', 'Funcional', 'Bola medicinal', ARRAY['medicine ball','med ball'], NULL),
    ('slam', 'Slam ball', 'Funcional', 'Bola medicinal', ARRAY['bola de impacto'], ARRAY['703']),
    ('wall-ball', 'Wall ball', 'Funcional', 'Bola medicinal', ARRAY['bola de parede'], ARRAY['401','572']),
    ('saco', 'Sandbag', 'Funcional', NULL, ARRAY['saco de areia','bolsa de peso'], ARRAY[]::text[]),
    ('bulgaro', 'Saco búlgaro', 'Funcional', NULL, ARRAY['bulgarian bag'], ARRAY[]::text[]),
    ('escada-agilidade', 'Escada de agilidade', 'Funcional', NULL, ARRAY['escada de coordenação','escada de solo'], ARRAY[]::text[]),
    ('cones', 'Cones de agilidade', 'Funcional', NULL, ARRAY['cone de treino','chapéu chinês','marcadores'], ARRAY[]::text[]),
    ('trampolim', 'Mini trampolim', 'Funcional', NULL, ARRAY['jump','cama elástica','mini jump'], ARRAY[]::text[]),
    ('corda-subida', 'Corda de escalada', 'Funcional', NULL, ARRAY['subida na corda','rope climb'], ARRAY[]::text[]),
    ('colete', 'Colete de peso', 'Funcional', NULL, ARRAY['colete lastrado','colete de carga'], ARRAY[]::text[]),
    ('pegada', 'Apoios para flexão', 'Funcional', NULL, ARRAY['paraletes','mini paralelas','push up bars'], ARRAY[]::text[]),

    -- Mobilidade e pilates
    ('suica', 'Bola suíça', 'Mobilidade e pilates', 'Bola suíça', ARRAY['bola suíça de 65 cm','fitball','bola de pilates','bola de ginástica'], NULL),
    ('elastico', 'Faixa elástica', 'Mobilidade e pilates', 'Elástico', ARRAY['theraband','elástico de resistência','faixa de resistência'], NULL),
    ('mini-band', 'Mini band', 'Mobilidade e pilates', 'Elástico', ARRAY['miniband','elástico circular','faixa de glúteo'], ARRAY['215','7','427','583']),
    ('super-band', 'Super band', 'Mobilidade e pilates', 'Elástico', ARRAY['power band','superband','elástico longo'], ARRAY['213','421','423','426','17','218','11']),
    ('extensor', 'Extensor elástico com alças', 'Mobilidade e pilates', 'Elástico', ARRAY['tubo elástico','elástico com pegador'], ARRAY['5','6','9','12','15','217']),
    ('colchonete', 'Colchonete', 'Mobilidade e pilates', NULL, ARRAY['mat de yoga','tapete de exercício','tatame'], ARRAY['567','278','149','144','576','515','687','438']),
    ('rolo', 'Rolo miofascial', 'Mobilidade e pilates', 'Rolo miofascial', ARRAY['foam roller','rolo de liberação'], NULL),
    ('discos', 'Discos deslizantes', 'Mobilidade e pilates', 'Disco deslizante', ARRAY['sliders','disco deslizante'], NULL),
    ('bosu', 'Meia bola de equilíbrio', 'Mobilidade e pilates', NULL, ARRAY['bosu','bola bosu'], ARRAY[]::text[]),
    ('disco-equilibrio', 'Disco de equilíbrio', 'Mobilidade e pilates', NULL, ARRAY['disco proprioceptivo','balanço','almofada de equilíbrio'], ARRAY[]::text[]),
    ('prancha-equilibrio', 'Prancha de equilíbrio', 'Mobilidade e pilates', NULL, ARRAY['balance board','prancha proprioceptiva'], ARRAY[]::text[]),
    ('bastao', 'Bastão de mobilidade', 'Mobilidade e pilates', 'Bastão', ARRAY['bastão de alongamento','bastão'], NULL),
    ('espaldar', 'Espaldar', 'Mobilidade e pilates', NULL, ARRAY['barra de ling','espaldar de madeira'], ARRAY[]::text[]),
    ('bloco', 'Blocos de yoga', 'Mobilidade e pilates', NULL, ARRAY['tijolo de ioga','bloco de yoga'], ARRAY[]::text[]),
    ('anel', 'Anel de pilates', 'Mobilidade e pilates', NULL, ARRAY['magic circle','flex ring'], ARRAY[]::text[]),
    ('reformer', 'Reformer de pilates', 'Mobilidade e pilates', NULL, ARRAY['reformer','carrinho de pilates'], ARRAY[]::text[]),
    ('cadillac', 'Cadillac de pilates', 'Mobilidade e pilates', NULL, ARRAY['trapézio de pilates','cadillac'], ARRAY[]::text[]),
    ('chair', 'Chair de pilates', 'Mobilidade e pilates', NULL, ARRAY['wunda chair','combo chair'], ARRAY[]::text[]),
    ('barrel', 'Ladder barrel', 'Mobilidade e pilates', NULL, ARRAY['barril de pilates','barrel'], ARRAY[]::text[]),

    -- Acessórios
    ('rolo-punho', 'Rolo de punho', 'Acessórios', 'Rolo de punho', ARRAY['wrist roller','rolo de antebraço'], NULL),
    ('grip', 'Fortalecedor de mão', 'Acessórios', NULL, ARRAY['hand grip','handgrip','gripper'], ARRAY[]::text[]),
    ('strap', 'Straps de levantamento', 'Acessórios', NULL, ARRAY['fitas de pegada','alça de levantamento'], ARRAY[]::text[]),
    ('cinto', 'Cinturão de musculação', 'Acessórios', NULL, ARRAY['cinto de lombar','cinto de levantamento'], ARRAY[]::text[]),
    ('cinto-carga', 'Cinturão com corrente', 'Acessórios', NULL, ARRAY['dip belt','cinto de carga'], ARRAY['402']),
    ('presilhas', 'Presilhas de barra', 'Acessórios', NULL, ARRAY['travas de barra','anilhas de fixação','collars'], ARRAY[]::text[]),
    ('protetor', 'Protetor de barra', 'Acessórios', NULL, ARRAY['almofada de barra','espuma para barra','bar pad'], ARRAY[]::text[]),
    ('cunha', 'Cunha de agachamento', 'Acessórios', NULL, ARRAY['rampa para panturrilha','plataforma inclinada'], ARRAY[]::text[]),
    ('mochila', 'Mochila de carga', 'Acessórios', 'Mochila', ARRAY['mochila'], NULL),
    ('toalha', 'Toalha', 'Acessórios', 'Toalha', ARRAY['toalha de treino'], NULL),
    ('apoio', 'Poste de apoio', 'Acessórios', 'Poste ou bastão de apoio', ARRAY['poste ou bastão de apoio'], NULL),
    ('parede', 'Parede de apoio', 'Acessórios', 'Parede', ARRAY['parede'], NULL);

CREATE TABLE equipamentos_movekit (
    modelo text NOT NULL REFERENCES catalogo_equipamentos(codigo),
    movekit_id text NOT NULL REFERENCES catalogo_movekit(id),
    PRIMARY KEY (modelo,movekit_id)
);
INSERT INTO equipamentos_movekit (modelo,movekit_id)
    SELECT codigo,unnest(movimentos) FROM catalogo_equipamentos WHERE movimentos IS NOT NULL
    UNION ALL
    SELECT m.codigo,c.id FROM catalogo_equipamentos m JOIN catalogo_movekit c
      ON (c.ficha->'equipamentos') ? m.tipo
    WHERE m.movimentos IS NULL AND
      (m.codigo<>'barra-olimpica' OR c.id NOT IN ('145','146','478','606','395','396','554'));
ALTER TABLE catalogo_equipamentos DROP COLUMN movimentos;

ALTER TABLE equipamentos_treino ADD COLUMN modelo text REFERENCES catalogo_equipamentos(codigo);
-- O nome identifica a unidade física. Dois aparelhos podem compartilhar um modelo.
CREATE INDEX equipamentos_treino_modelo ON equipamentos_treino(academia_id,modelo) WHERE modelo IS NOT NULL;

-- Reconhece cadastros antigos por nome ou sinônimo exato sem reescrever as fichas.
CREATE TABLE nomes_catalogo_equipamentos (
    nome text PRIMARY KEY,
    modelo text NOT NULL REFERENCES catalogo_equipamentos(codigo)
);
INSERT INTO nomes_catalogo_equipamentos (nome,modelo)
    SELECT DISTINCT translate(lower(n.nome),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc'), c.codigo
    FROM catalogo_equipamentos c CROSS JOIN LATERAL unnest(array_prepend(c.nome,c.apelidos)) n(nome);

CREATE VIEW equipamentos_classificados AS
SELECT e.academia_id,e.id,e.nome,e.tipo,e.imagem,e.arquivado_em,coalesce(e.modelo,c.codigo) AS modelo
FROM equipamentos_treino e LEFT JOIN nomes_catalogo_equipamentos n
 ON e.modelo IS NULL AND translate(lower(btrim(e.nome)),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc')=n.nome
LEFT JOIN catalogo_equipamentos c ON n.modelo=c.codigo AND (e.tipo IS NULL OR e.tipo=c.tipo);

COMMIT;
