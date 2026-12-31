// Referências públicas de produto. A academia só armazena o código, nunca uma URL externa.
// Manter a página de origem junto da miniatura e conferir a disponibilidade com o ensaio de fotos.
export type Referencia = { foto: string; origem: string };

export const fotosEquipamentos = new Map<string, Referencia>([
  [
    'halteres',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/863_dumbbells_gymleco.jpg?v=1782125490&width=480',
      origem: 'https://gymleco.com/products/polyurethane-dumbbells-5-80kg',
    },
  ],
  [
    'barra-olimpica',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0802/1508/1237/files/429994_01.jpg?v=1783521591&width=480',
      origem: 'https://titan.fitness/products/aluminum-olympic-technique-bar',
    },
  ],
  [
    'anilhas',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/822_group.webp?v=1740387838&width=480',
      origem: 'https://gymleco.com/products/black-weight-plates-in-polyurethane-with-handles',
    },
  ],
  [
    'kettlebell',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco_Kettlebell_Iron_all.jpg?v=1736426195&width=480',
      origem: 'https://gymleco.com/products/kettlebells-iron-4-56-kg',
    },
  ],
  [
    'barra-w',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0654/3346/9125/files/B43A3090.jpg?v=1764593816&width=480',
      origem: 'https://bellsofsteel.us/products/ez-curl-bar',
    },
  ],
  [
    'barra-h',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0802/1508/1237/files/430005_01.jpg?v=1785442824&width=480',
      origem: 'https://titan.fitness/products/34-in-olympic-triceps-bar-chrome',
    },
  ],
  [
    'barra-hexagonal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Hexbar-20kg-418-main.jpg?v=1734512696&width=480',
      origem: 'https://gymleco.com/products/hex-bar-20-kg',
    },
  ],
  [
    'barra-curta',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0654/3346/9125/files/SHORT-UTL-BAR-carousel-1_53bbe1d3-4612-4eea-a5cd-64dcdbb0ff16.jpg?v=1764593652&width=480',
      origem: 'https://bellsofsteel.us/products/short-barbell',
    },
  ],
  [
    'barra-safety',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0802/1508/1237/files/430410_01.jpg?v=1762987775&width=480',
      origem: 'https://titan.fitness/products/safety-squat-olympic-bar',
    },
  ],
  [
    'barra-multi',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0802/1508/1237/files/430327_01.jpg?v=1790189212&width=480',
      origem: 'https://titan.fitness/products/multi-grip-barbell',
    },
  ],
  [
    'barra-fixa-peso',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/828-828c.png?v=1757663848&width=480',
      origem: 'https://gymleco.com/products/fixed-barbells-chrome',
    },
  ],
  [
    'halter-ajustavel',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0574/1215/7598/files/KG_Quickdraw_-_30KG_-_thumbnail.jpg?v=1712591217&width=480',
      origem: 'https://repfitness.com/products/quickdraw-adjustable-dumbbell-kg',
    },
  ],
  [
    'halter-hexagonal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/hex_dubmbells_gymleco.webp?v=1782126351&width=480',
      origem: 'https://gymleco.com/products/hex-dumbbells-1-35-kg',
    },
  ],
  [
    'bumper',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/824H_group.webp?v=1736785828&width=480',
      origem: 'https://gymleco.com/products/bumper-plates',
    },
  ],
  [
    'landmine',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/816A-gymleco-joystick.webp?v=1787809228&width=480',
      origem: 'https://gymleco.com/products/core-trainer-adapter-joystick',
    },
  ],
  [
    'caneleira',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0869/1800/5079/files/100551_P1.jpg?v=1733484662&width=480',
      origem: 'https://www.gorillasports.co.uk/products/ankle-and-wrist-weights-0-5-5-0-kg',
    },
  ],
  [
    'leg-45',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/243LegPress45.png?v=1768383417&width=480',
      origem: 'https://gymleco.com/products/243-leg-press-45',
    },
  ],
  [
    'leg-horizontal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/343SeatedLegPress.png?v=1768383568&width=480',
      origem: 'https://gymleco.com/products/343-seated-leg-press',
    },
  ],
  [
    'leg-vertical',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0802/1508/1237/files/400573_01.jpg?v=1780514003&width=480',
      origem: 'https://titan.fitness/products/vertical-leg-press',
    },
  ],
  [
    'extensora',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/340.png?v=1769065306&width=480',
      origem: 'https://gymleco.com/products/340-leg-extension',
    },
  ],
  [
    'flexora',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/seated-leg-curl-341-selectorized-gym-machine-sittande-larcurl-viktmagasinsmaskin.jpg?v=1734363277&width=480',
      origem: 'https://gymleco.com/products/341-seated-leg-curl',
    },
  ],
  [
    'mesa-flexora',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-342.02.jpg?v=1734421559&width=480',
      origem: 'https://gymleco.com/products/342-lying-leg-curl',
    },
  ],
  [
    'flexora-em-pe',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-042-2.jpg?v=1733997652&width=480',
      origem: 'https://gymleco.com/products/042-standing-leg-curl',
    },
  ],
  [
    'abdutora',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-364-3.jpg?v=1733998202&width=480',
      origem: 'https://gymleco.com/products/364-adductor-abductor',
    },
  ],
  [
    'adutora',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0599/3624/3866/products/Monster-Series-Adductor-abductor.jpg?v=1646480109&width=480',
      origem: 'https://www.primalstrength.com/products/pin-loaded-adductor-abductor',
    },
  ],
  [
    'adutora-dupla',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/964Abductor_Adductor.webp?v=1793885951&width=480',
      origem: 'https://gymleco.com/products/964-abductor-adductor',
    },
  ],
  [
    'hack',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/244Hacklift.png?v=1768383451&width=480',
      origem: 'https://gymleco.com/products/244-hacklift',
    },
  ],
  [
    'pendulo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/045Pendulumsquat.webp?v=1790948660&width=480',
      origem: 'https://gymleco.com/products/045-pendulum-squat',
    },
  ],
  [
    'belt-squat',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-082.jpg?v=1734094550&width=480',
      origem: 'https://gymleco.com/products/082-belt-squat-machine',
    },
  ],
  [
    'sissy',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-144.jpg?v=1739521428&width=480',
      origem: 'https://gymleco.com/products/sissy-squat',
    },
  ],
  [
    'pelvica',
    {
      foto: 'https://cdn.shopify.com/s/files/1/2177/2899/files/RMRLP1015hipthrust.png?v=1731549923&width=480',
      origem:
        'https://gymdirect.com.au/products/rmc-glute-drive-hip-thruster-plate-loaded-voltz-series',
    },
  ],
  [
    'gluteo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/060-gluteus-one-leg-kick.jpg?v=1734010333&width=480',
      origem: 'https://gymleco.com/products/060-glute-kickback',
    },
  ],
  [
    'multi-hip',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/369-multihip.webp?v=1734000163&width=480',
      origem: 'https://gymleco.com/products/369-multihip-machine',
    },
  ],
  [
    'gemeos-sentado',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-145.jpg?v=1734353414&width=480',
      origem: 'https://gymleco.com/products/145-seated-calf-press',
    },
  ],
  [
    'gemeos-em-pe',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-347-1-1.png?v=1734425240&width=480',
      origem: 'https://gymleco.com/products/347-standing-calf-press',
    },
  ],
  [
    'gemeos-horizontal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/2177/2899/files/PC1608F_1500x1500_2a08e0a7-c9c0-4f1c-9eb3-585c4e8a3921.png?v=1741564795&width=480',
      origem:
        'https://gymdirect.com.au/products/rmc-dual-function-pin-loaded-leg-press-calf-extension-voltz-series',
    },
  ],
  [
    'nordico',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0264/7028/5361/files/TBG.NBEV3.png?v=1794756436&width=480',
      origem: 'https://www.northernfitness.ca/products/nordic-back-extension-machine',
    },
  ],
  [
    'stiff',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-083-1.jpg?v=1734095656&width=480',
      origem: 'https://gymleco.com/products/083-deadlift-squat-machine',
    },
  ],
  [
    'supino',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/021-seated-chest-press.webp?v=1790948515&width=480',
      origem: 'https://gymleco.com/products/021-seated-chest-press',
    },
  ],
  [
    'supino-inclinado',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-020-1.jpg?v=1733909797&width=480',
      origem: 'https://gymleco.com/products/020-lateral-incline-bench-press',
    },
  ],
  [
    'supino-declinado',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/027DeclineChestPress.webp?v=1790948611&width=480',
      origem: 'https://gymleco.com/products/027-decline-chest-press',
    },
  ],
  [
    'voador',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-323-3.jpg?v=1734008803&width=480',
      origem: 'https://gymleco.com/products/323-seated-pec-deck',
    },
  ],
  [
    'voador-duplo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/935PecDeck_Shouldersw.handle.webp?v=1793885847&width=480',
      origem: 'https://gymleco.com/products/935-pec-deck-rear-deltoid-shoulder',
    },
  ],
  [
    'desenvolvimento',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-330-1-4.jpg?v=1734012509&width=480',
      origem: 'https://gymleco.com/products/330-shoulder-press',
    },
  ],
  [
    'elevacao-lateral',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/334StandingSideLateral.png?v=1768383496&width=480',
      origem: 'https://gymleco.com/products/334-standing-side-lateral',
    },
  ],
  [
    'inverso',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco_333_Rear_Deltoid_Shoulder.jpg?v=1772201381&width=480',
      origem: 'https://gymleco.com/products/333-rear-deltoid-shoulder',
    },
  ],
  [
    'puxada-alta',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/211.jpg?v=1734095448&width=480',
      origem: 'https://gymleco.com/products/211-lateral-pulldown',
    },
  ],
  [
    'remada-baixa',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/210.jpg?v=1734094622&width=480',
      origem: 'https://gymleco.com/products/210-seated-row-cable-machine',
    },
  ],
  [
    'remada',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-012-2.jpg?v=1733846786&width=480',
      origem: 'https://gymleco.com/products/012-iso-lateral-low-row',
    },
  ],
  [
    'remada-alta',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/013Isolateralhighrow_1.webp?v=1790948467&width=480',
      origem: 'https://gymleco.com/products/013-iso-lateral-high-row',
    },
  ],
  [
    'remada-t',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/116_Incline_T-Bar_Row.jpg?v=1767006427&width=480',
      origem: 'https://gymleco.com/products/116-incline-t-bar-row',
    },
  ],
  [
    'pulldown',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/011-iso-lateral-pulldown-latsdrag_1.webp?v=1733843385&width=480',
      origem: 'https://gymleco.com/products/011-iso-lateral-pulldown',
    },
  ],
  [
    'pullover',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-324.jpg?v=1734009652&width=480',
      origem: 'https://gymleco.com/products/324-pullover',
    },
  ],
  [
    'graviton',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/314ChinsDips.png?v=1767007522&width=480',
      origem: 'https://gymleco.com/products/314-chins-dips',
    },
  ],
  [
    'scott-maquina',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-350-1-4.jpg?v=1734427714&width=480',
      origem: 'https://gymleco.com/products/350-biceps-curl-machine',
    },
  ],
  [
    'triceps',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/triceps-extension-351-selectorized-gym-machine-gymleco-triceps-viktmagasinsmaskin-back-rest-ryggdyna.jpg?v=1734428512&width=480',
      origem: 'https://gymleco.com/products/351-triceps-extension',
    },
  ],
  [
    'mergulho',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-055.jpg?v=1734008500&width=480',
      origem: 'https://gymleco.com/products/055-dip-press',
    },
  ],
  [
    'cabos',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/gymleco-cable-cross-kryssdrag-725.jpg?v=1734352136&width=480',
      origem: 'https://gymleco.com/products/725-cable-cross-adjustable-2x75-kg',
    },
  ],
  [
    'polia',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/225B_Half_of_a_Cable_Cross.png?v=1774607885&width=480',
      origem: 'https://gymleco.com/products/225b-half-of-a-cable-cross',
    },
  ],
  [
    'multiestacao',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/215_1.jpg?v=1767007024&width=480',
      origem: 'https://gymleco.com/products/215-four-station-multi-gym',
    },
  ],
  [
    'corda',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R112-Gymleco-Triceps-Rope-Handle-70-cm.jpg?v=1736771708&width=480',
      origem: 'https://gymleco.com/products/tricep-rope-68-cm',
    },
  ],
  [
    'triangulo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R108-Gymleco-Row-Handle-1.jpg?v=1736771225&width=480',
      origem: 'https://gymleco.com/products/fixed-row-handle',
    },
  ],
  [
    'puxador-reto',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/r101-Gymleco-Straight-Handle-rotating-1.jpg?v=1736764184&width=480',
      origem: 'https://gymleco.com/products/short-straight-rotating-handle',
    },
  ],
  [
    'puxador-longo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R122-Gymleco-Lateral-Pull-Handle-Bend.jpg?v=1736773714&width=480',
      origem: 'https://gymleco.com/products/lateral-pull-fixed-handle',
    },
  ],
  [
    'puxador-v',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R115-Gymleco-Triceps-Handle-rotating-30-cm.jpg?v=1736772174&width=480',
      origem: 'https://gymleco.com/products/rotating-triceps-handle',
    },
  ],
  [
    'manopla',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/r107-Gymleco-One-handed-Handle.jpg?v=1736770886&width=480',
      origem: 'https://gymleco.com/products/single-grip-handles',
    },
  ],
  [
    'tornozeleira',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R849NylonAnkleStraps.png?v=1768383891&width=480',
      origem: 'https://gymleco.com/products/nylon-ankle-straps',
    },
  ],
  [
    'pegador-neutro',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R102-Gymleco-Parelell-Handle-Straight-75-cm-1.jpg?v=1736765283&width=480',
      origem: 'https://gymleco.com/products/rotating-paralell-handle-75-cm',
    },
  ],
  [
    'banco-regulavel',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-190-2.jpg?v=1734432051&width=480',
      origem: 'https://gymleco.com/products/adjustable-gym-bench',
    },
  ],
  [
    'banco-reto',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-191-1.jpg?v=1734433152&width=480',
      origem: 'https://gymleco.com/products/fixed-flat-bench',
    },
  ],
  [
    'banco-inclinado',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco_790-bench.jpg?v=1780642687&width=480',
      origem: 'https://gymleco.com/products/adjustable-gym-bench-home-gym',
    },
  ],
  [
    'banco-declinado',
    {
      foto: 'https://cdn.shopify.com/s/files/1/2177/2899/files/PTT0228F_commercial_decline_bench_2.png?v=1722473461&width=480',
      origem: 'https://gymdirect.com.au/products/rmc-commercial-decline-bench-black-voltz-series',
    },
  ],
  [
    'banco-supino',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-122F.jpg?v=1734446882&width=480',
      origem: 'https://gymleco.com/products/bench-press-fixed-bar-holder',
    },
  ],
  [
    'banco-supino-i',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-120-1-1.jpg?v=1734446433&width=480',
      origem: 'https://gymleco.com/products/incline-bench-press',
    },
  ],
  [
    'banco-supino-d',
    {
      foto: 'https://cdn.shopify.com/s/files/1/2177/2899/files/Olympicbenchpress_2.png?v=1742435813&width=480',
      origem:
        'https://gymdirect.com.au/products/rmc-olympic-decline-bench-press-blitz-rmc-bzbp1003',
    },
  ],
  [
    'banco-scott',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-151.jpg?v=1734451589&width=480',
      origem: 'https://gymleco.com/products/seated-scott-curl-bench',
    },
  ],
  [
    'banco-pelvica',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/166-hip-thrust-bench-hoftlyft-bank-gymleco.jpg?v=1734449366&width=480',
      origem: 'https://gymleco.com/products/hip-thrust-bench',
    },
  ],
  [
    'smith',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/280smithmachinemirror.webp?v=1790948846&width=480',
      origem: 'https://gymleco.com/products/280-smith-machine',
    },
  ],
  [
    'rack',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/649_Power_RackCage.png?v=1774606147&width=480',
      origem: 'https://gymleco.com/products/power-rack-cage',
    },
  ],
  [
    'suporte',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/148-rack-squat-bench-press-gymleco.jpg?v=1737040729&width=480',
      origem: 'https://gymleco.com/products/squat-rack',
    },
  ],
  [
    'barra-fixa',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/110V.jpg?v=1736849556&width=480',
      origem: 'https://gymleco.com/products/110v-wall-mounted-pull-up-rack',
    },
  ],
  [
    'paralelas',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-155-2.jpg?v=1736851530&width=480',
      origem: 'https://gymleco.com/products/dip-press-stand',
    },
  ],
  [
    'torre',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/179_Leglift_with_Chins_and_Dips.png?v=1774606050&width=480',
      origem: 'https://gymleco.com/products/leglift-with-chins-and-dips',
    },
  ],
  [
    'plataforma',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/lyftarpodium-891.jpg?v=1780927807&width=480',
      origem: 'https://gymleco.com/products/weightlifting-platform-2x3m',
    },
  ],
  [
    'cadeira',
    {
      foto: 'https://images.unsplash.com/photo-1699588772787-1eed3b726e0a?auto=format&fit=max&w=480&h=480&q=85',
      origem: 'https://unsplash.com/photos/iBxQvOLuKb4',
    },
  ],
  [
    'esteira',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/LTX150-2.jpg?v=1736868759&width=480',
      origem: 'https://gymleco.com/products/commercial-treadmill-with-self-lubrication',
    },
  ],
  [
    'esteira-curva',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/LHR500-PIC.jpg?v=1736867579&width=480',
      origem: 'https://gymleco.com/products/commercial-treadmill-motorless',
    },
  ],
  [
    'bike',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/L7029L-upright-exercise-bike-cardio-gymleco-motionscykel-konditionstraning.jpg?v=1737023489&width=480',
      origem: 'https://gymleco.com/products/upright-bike-commercial',
    },
  ],
  [
    'bike-reclinada',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/7239L-training-exercise-recumbent-bike-gymleco-traningscykel-cardio-konditionstraning.jpg?v=1737024420&width=480',
      origem: 'https://gymleco.com/products/recumbent-bike-commercial',
    },
  ],
  [
    'spinning',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/LS-1-Gymleco-Indoor-Bike-2-1.png?v=1736953310&width=480',
      origem: 'https://gymleco.com/products/indoor-bike',
    },
  ],
  [
    'air-bike',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco_airbike.jpg?v=1736952709&width=480',
      origem: 'https://gymleco.com/products/airbike',
    },
  ],
  [
    'eliptico',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/L7509L-crosstrainer-gymleco-cardio-konditionstraning.jpg?v=1736951902&width=480',
      origem: 'https://gymleco.com/products/crosstrainer-commercial-elliptical',
    },
  ],
  [
    'escada',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/st22sstairmachine.webp?v=1793101996&width=480',
      origem: 'https://gymleco.com/products/stair-climber-machine-commercial',
    },
  ],
  [
    'remo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/concept-rodd.jpg?v=1737035824&width=480',
      origem: 'https://gymleco.com/products/concept-2-rowerg',
    },
  ],
  [
    'ski',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/concept-stak.jpg?v=1737038815&width=480',
      origem: 'https://gymleco.com/products/concept-2-skierg-floor',
    },
  ],
  [
    'escalada',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0599/3624/3866/products/versa-climber-sport.jpg?v=1646473061&width=480',
      origem: 'https://www.primalstrength.com/products/versaclimber-sport',
    },
  ],
  [
    'arc',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0538/8307/6805/files/total-body-arc-black-SL-1000x1000.jpg?v=1748945397&width=480',
      origem: 'https://shop.lifefitness.com/products/club-series-total-body-arc-trainer',
    },
  ],
  [
    'abdominal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-070.-1.jpg?v=1734093239&width=480',
      origem: 'https://gymleco.com/products/070-seated-abs-machine',
    },
  ],
  [
    'rotacao',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-375-01-2-scaled-1.jpg?v=1738160830&width=480',
      origem: 'https://gymleco.com/products/375-torso-rotation',
    },
  ],
  [
    'lombar',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-365.jpg?v=1733998883&width=480',
      origem: 'https://gymleco.com/products/365a-lumbar-abdominal',
    },
  ],
  [
    'romano',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/162F45Gymlecobench.webp?v=1790948775&width=480',
      origem: 'https://gymleco.com/products/back-raise-45',
    },
  ],
  [
    'ghd',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/GHD.jpg?v=1737131024&width=480',
      origem: 'https://gymleco.com/products/glute-ham-developer-ghd',
    },
  ],
  [
    'reversa',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/062-reverse-hyper-pendulum.jpg?v=1734086280&width=480',
      origem: 'https://gymleco.com/products/063-reverse-hyper-pendulum',
    },
  ],
  [
    'banco-abdominal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/adjustable-decline-gym-bench-194r-gymleco-stallbar-bank.jpg?v=1734443743&width=480',
      origem: 'https://gymleco.com/products/decline-adjustable-bench',
    },
  ],
  [
    'roda',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/ab-roll.jpg?v=1737106650&width=480',
      origem: 'https://gymleco.com/products/ab-roller',
    },
  ],
  [
    'abmat',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/770-abmat.webp?v=1737106445&width=480',
      origem: 'https://gymleco.com/products/ab-mat',
    },
  ],
  [
    'trx',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0574/1215/7598/files/TRX-STRONG-Thumbnail_e700a815-b3cd-41cf-aae9-05ed11c2fe4a.jpg?v=1751476408&width=480',
      origem: 'https://repfitness.com/products/trx-suspension-trainers',
    },
  ],
  [
    'caixa',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/PLYO-BOX.jpg?v=1737118998&width=480',
      origem: 'https://gymleco.com/products/wooden-plyo-box-70x60x50-cm',
    },
  ],
  [
    'step',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco_step-up-brada-step-up-board-black-setting-low-lage-lagt.jpg?v=1737111164&width=480',
      origem: 'https://gymleco.com/products/step-up-board',
    },
  ],
  [
    'naval',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/ae884957-3728-4777-8fc2-30725626d7a7.jpg?v=1737101148&width=480',
      origem: 'https://gymleco.com/products/premium-battle-rope',
    },
  ],
  [
    'pular',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/A-714-Gymleco-Speed-Jump-Pro-scaled-1.jpg?v=1737105281&width=480',
      origem: 'https://gymleco.com/products/jump-rope-pro',
    },
  ],
  [
    'argolas',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/wooden-gymnastic-rings.jpg?v=1737122513&width=480',
      origem: 'https://gymleco.com/products/wooden-roman-rings',
    },
  ],
  [
    'treno',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gi-685.jpg?v=1736865943&width=480',
      origem: 'https://gymleco.com/products/prowler-sled',
    },
  ],
  [
    'medicinal',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco-medicine_ball_group_022ffe4b-7cdb-4ea3-b3c8-d911ad4e54a5.jpg?v=1764669888&width=480',
      origem: 'https://gymleco.com/products/medicine-ball-1-10-kg',
    },
  ],
  [
    'slam',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/slam_ball_single_gymleco.jpg?v=1751294716&width=480',
      origem: 'https://gymleco.com/products/slam-balls-2-100-kg',
    },
  ],
  [
    'wall-ball',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco-wall_ball_group.jpg?v=1764670763&width=480',
      origem: 'https://gymleco.com/products/wall-balls-2-14-kg',
    },
  ],
  [
    'saco',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/8kg_20486e98-ae58-4f5c-8d25-451ffc0efd36.png?v=1747121496&width=480',
      origem: 'https://gymleco.com/products/power-fitness-sandbag',
    },
  ],
  [
    'bulgaro',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/787-Bulgarian-Bag-10-kg-gymleco.jpg?v=1736780347&width=480',
      origem: 'https://gymleco.com/products/bulgarian-bag',
    },
  ],
  [
    'escada-agilidade',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Agility.ladder.jpg?v=1736868791&width=480',
      origem: 'https://gymleco.com/products/agility-ladder',
    },
  ],
  [
    'cones',
    {
      foto: 'https://cdn.shopify.com/s/files/1/2177/2899/products/Agility-cone-set-8-x-23cm-Speed-and-Agility-Red-MWH9_RED8_6b47bbb9-5859-4ef9-b3c7-1bc49a1caf30.jpg?v=1631633823&width=480',
      origem: 'https://gymdirect.com.au/products/agility-cone-set-8-x-23cm',
    },
  ],
  [
    'trampolim',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0869/1800/5079/files/100974-00042-0001___P2.webp?v=1786002986&width=480',
      origem: 'https://www.gorillasports.co.uk/products/fitness-trampoline',
    },
  ],
  [
    'corda-subida',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/climbing-rope.jpg?v=1737040987&width=480',
      origem: 'https://gymleco.com/products/climbing-rope',
    },
  ],
  [
    'colete',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco-Tactical-Weights-2-scaled-1.webp?v=1792743113&width=480',
      origem: 'https://gymleco.com/products/tactical-weight-vest-green-black',
    },
  ],
  [
    'pegada',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/621.jpg?v=1737129452&width=480',
      origem: 'https://gymleco.com/products/push-up-bars',
    },
  ],
  [
    'suica',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/gymnastic_ball_1.jpg?v=1772100770&width=480',
      origem: 'https://gymleco.com/products/gymnastic-ball-55cm-65cm-75cm',
    },
  ],
  [
    'elastico',
    {
      foto: 'https://cdn.shopify.com/s/files/1/1728/2157/products/05-65399_FLAT-BANDS-3PK-PASTELS_A.jpg?v=1706825270&width=480',
      origem: 'https://www.gaiam.com/products/flat-bands-3-pack-1',
    },
  ],
  [
    'mini-band',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/gymleco_mini_band_5-pack.jpg?v=1768377266&width=480',
      origem: 'https://gymleco.com/products/mini-bands',
    },
  ],
  [
    'super-band',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/A-712_6-pack_ade15b54-d3a6-45fe-8b4c-685cbaa7f8e2.jpg?v=1768376883&width=480',
      origem: 'https://gymleco.com/products/weight-assist-bands',
    },
  ],
  [
    'extensor',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/A-711-SET-resistance-band-with-handle-gymleco.jpg?v=1768376576&width=480',
      origem: 'https://gymleco.com/products/resistance-band-with-handle',
    },
  ],
  [
    'colchonete',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/vikt_matta.jpg?v=1737109683&width=480',
      origem: 'https://gymleco.com/products/hygienic-mat-1500x600x8mm',
    },
  ],
  [
    'rolo',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/foam-roller-with-logo-1.webp?v=1737118098&width=480',
      origem: 'https://gymleco.com/products/high-quality-foam-roller',
    },
  ],
  [
    'discos',
    {
      foto: 'https://cdn.shopify.com/s/files/1/2177/2899/files/MorganSlidingDisksPair-Image1.png?v=1771474531&width=480',
      origem: 'https://gymdirect.com.au/products/morgan-sliding-disks-pair',
    },
  ],
  [
    'bosu',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/bosu-ball-black-scaled-1.jpg?v=1737123016&width=480',
      origem: 'https://gymleco.com/products/balance-trainer-ball',
    },
  ],
  [
    'disco-equilibrio',
    {
      foto: 'https://cdn.shopify.com/s/files/1/1728/2157/products/05-65359_BALANCE-CUSHION-BLACK_A_837ac41f-d71e-425e-bb03-da0f8ab662a9.jpg?v=1706825151&width=480',
      origem: 'https://www.gaiam.com/products/balance-cushion',
    },
  ],
  [
    'prancha-equilibrio',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Gymleco_Balansplatta-scaled-1.jpg?v=1737117419&width=480',
      origem: 'https://gymleco.com/products/wooden-balance-platform',
    },
  ],
  [
    'bastao',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0410/2868/1896/files/TrainingStickBend.png?v=1700345787&width=480',
      origem: 'https://stickmobility.com/products/individual-sticks',
    },
  ],
  [
    'espaldar',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/641313.webp?v=1794995044&width=480',
      origem: 'https://gymleco.com/products/wooden-wall-bar',
    },
  ],
  [
    'bloco',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/N126-yoga-block_1.png?v=1736868311&width=480',
      origem: 'https://gymleco.com/products/yoga-block-eva',
    },
  ],
  [
    'anel',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0869/1800/5079/files/pilates-ring-39-cm-gorilla-sports_100803-00019-0056_3.jpg?v=1733479277&width=480',
      origem: 'https://www.gorillasports.co.uk/products/pilates-ring-39-cm',
    },
  ],
  [
    'reformer',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0528/1649/products/Gratz_Pilates_Reformer_designer_84186790-2f6d-40d2-a73a-fd90d8abb15e.jpg?v=1796656892&width=480',
      origem: 'https://www.gratzpilates.com/products/pilates-reformer-maple-wood',
    },
  ],
  [
    'cadillac',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0528/1649/products/Gratz_Pilates_Aluminum_Cadillac_Front2_2bdaa9ac-a674-4acf-9088-58bdc2c1d9d1.png?v=1796833451&width=480',
      origem: 'https://www.gratzpilates.com/products/aluminum-cadillac',
    },
  ],
  [
    'chair',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0528/1649/products/GRATZ_PILATES_WUNDA_CHAIR.png?v=1796658624&width=480',
      origem: 'https://www.gratzpilates.com/products/wunda-chair',
    },
  ],
  [
    'barrel',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0528/1649/products/GRATZ_PILATES_LADDER_BARREL_8ef04582-4aa9-4262-b49b-206a5c8d07f7.png?v=1796658907&width=480',
      origem: 'https://www.gratzpilates.com/products/ladder-barrel',
    },
  ],
  [
    'rolo-punho',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0654/3346/9125/files/Wrist_20Roller_202.jpg?v=1770833612&width=480',
      origem: 'https://bellsofsteel.us/products/wrist-roller',
    },
  ],
  [
    'grip',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0869/1800/5079/files/100665-00055-0001___P1.jpg?v=1771917985&width=480',
      origem: 'https://www.gorillasports.co.uk/products/hand-grip-heavy-alu-black-100-350-lb',
    },
  ],
  [
    'strap',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R141NLiftingStraps_Nylon.png?v=1768383771&width=480',
      origem: 'https://gymleco.com/products/lifting-straps-nylon',
    },
  ],
  [
    'cinto',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/Image-2022-08-30-at-12.05.jpg?v=1736955024&width=480',
      origem: 'https://gymleco.com/products/training-belt-black-leather',
    },
  ],
  [
    'cinto-carga',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/dips-belt-leather.jpg?v=1737038656&width=480',
      origem: 'https://gymleco.com/products/dips-belt-in-leather-with-chain',
    },
  ],
  [
    'presilhas',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R408-Gymleco-Lock-Jaw-Pro-Collar.jpg?v=1737128352&width=480',
      origem: 'https://gymleco.com/products/lock-jaw-pro-collars',
    },
  ],
  [
    'protetor',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/R110L-Hip-Thrust-Barbell-Pad-D15x50cm-1.jpg?v=1736779723&width=480',
      origem: 'https://gymleco.com/products/hip-thrust-barbell-pad',
    },
  ],
  [
    'cunha',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0850/4147/9946/files/squatwedge.webp?v=1736778139&width=480',
      origem: 'https://gymleco.com/products/squat-wedges',
    },
  ],
  [
    'mochila',
    {
      foto: 'https://cdn.shopify.com/s/files/1/0275/4985/9940/files/rucker-5-20l-black-orange_1-demoire.jpg?v=1778180807&width=480',
      origem: 'https://www.goruck.com/products/rucker',
    },
  ],
  [
    'toalha',
    {
      foto: 'https://images.unsplash.com/photo-1638232928539-6e91c47ddec5?auto=format&fit=max&w=480&h=480&q=85',
      origem: 'https://unsplash.com/photos/46g2RzaaxJ0',
    },
  ],
  [
    'apoio',
    {
      foto: 'https://cdn.shopify.com/s/files/1/1950/1891/files/01_HERO_4e298521-c9d2-4b92-a500-80fe03622ae4.jpg?v=1748920111&width=480',
      origem: 'https://www.gymandfitness.com.au/products/force-usa-12ft-upright',
    },
  ],
  [
    'parede',
    {
      foto: 'https://images.unsplash.com/photo-1557564437-0995702f88fc?auto=format&fit=max&w=480&h=480&q=85',
      origem: 'https://unsplash.com/photos/gNzqerPFtWs',
    },
  ],
]);
