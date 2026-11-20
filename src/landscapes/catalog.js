export const tideSunDirections = [
  [-7, 7.5, 3],
  [-8, 6, 3],
  [-7, 5.5, 2],
  [-8, 3.8, -3],
];

export const atlas = {
  lake: {
    title: '高山湖泊',
    en: 'ALPINE LAKE',
    cycle: '湖畔四季',
    cycleEn: 'LAKE SEASONS',
    phases: [
      ['春融', 'ICE BREAK', '残冰沿裂隙分开，山影在初开的水面上轻轻摇晃。', '#45686a', '#fff0ce'],
      ['盛夏', 'HIGH SUMMER', '循着岸边的林带，看山色如何沉入湖面。', '#385d65', '#fff4d1'],
      ['秋林', 'AUTUMN CANOPY', '林带从墨绿转为铜黄，冷色的湖面衬出山脚的暖意。', '#665746', '#ffcf87'],
      ['冬寂', 'WINTER STILL', '雪盖住树冠与石坡，山体的棱线留在雪面之上。', '#44586b', '#e8f3ff'],
    ],
  },
  pine: {
    title: '山脊孤松',
    en: 'RIDGELINE PINE',
    cycle: '山中天气',
    cycleEn: 'RIDGE WEATHER',
    phases: [
      ['山风', 'RIDGE WIND', '看树梢和枝根，阵风经过时，两处摆动的幅度各有不同。', '#4a5d50', '#ffe3ac'],
      ['晨霜', 'HOARFROST', '细白霜边勾出针束，背光处依然透着松绿。', '#536370', '#eff8ff'],
      ['骤雨', 'PASSING RAIN', '斜雨掠过枝梢，湿树皮的沟纹显得更深。', '#344b54', '#c3d6df'],
      ['枝雪', 'SNOW LOAD', '积雪压低枝梢，留意雪团滑落后枝条的回弹。', '#516175', '#e1ecff'],
    ],
  },
  court: {
    title: '江南小院',
    en: 'JIANGNAN COURTYARD',
    cycle: '檐下四季',
    cycleEn: 'COURTYARD SEASONS',
    phases: [
      ['春雨', 'EAVES IN RAIN', '雨从瓦垄汇到檐口，在院里的水洼中落成一圈圈细纹。', '#40585a', '#e5eddf'],
      ['夏荫', 'SUMMER SHADE', '青枫的叶影落在石板上，风一动，疏密便换了位置。', '#526653', '#fff0bf'],
      ['秋叶', 'FALLEN LEAVES', '树色转暖，石板缝里也留下一点秋色。', '#615342', '#ffcf91'],
      ['冬庭', 'SNOW ON TILE', '坡屋顶托住新雪，檐口仍能看清逐片铺排的灰瓦。', '#4c5b69', '#e3edff'],
    ],
  },
  tide: {
    title: '潮间岩岸',
    en: 'INTERTIDAL SHELF',
    cycle: '一潮一汐',
    cycleEn: 'TIDAL CYCLE',
    phases: [
      ['满潮', 'HIGH WATER', '岩脊露出海面，浅色细浪沿岩缘聚拢。', '#38555c', '#ffebc7'],
      ['退潮', 'EBB TIDE', '沿礁沟看水线后退，刚露出的湿岩比高处的干岩颜色更深。', '#456463', '#f5e5c8'],
      ['低潮', 'LOW WATER', '外海退去，岩窝里还留着一汪水。点「细看」可以看到池沿的藤壶。', '#4c5e56', '#ffe1ac'],
      ['暮涨', 'FLOOD TIDE', '暮色照进水道，回涨的海水再次漫过礁盘。', '#5c5158', '#ffa874'],
    ],
  },
  rice: {
    title: '山间梯田',
    en: 'RICE TERRACES',
    cycle: '一季稻作',
    cycleEn: 'RICE CALENDAR',
    phases: [
      ['春水', 'FLOODED PADDIES', '山脚的田刚灌满水。放低视角，两道山脊的倒影会落进田埂之间。', '#495f5c', '#fff1cb'],
      ['夏青', 'GREEN BLADES', '风从一端吹入，青苗一畦接一畦地俯下又抬起。', '#50634c', '#fff1ba'],
      ['秋穗', 'GOLDEN GRAIN', '成熟的谷粒把穗轴拉弯，迎光的一侧呈蜜金色。', '#68573c', '#ffd294'],
      ['冬霜', 'FROSTED STUBBLE', '收割后的稻茬在田面留下行列，田埂边泛起一层浅霜。', '#54616a', '#e6f1ff'],
    ],
  },
  dunes: {
    title: '风纹沙丘',
    en: 'AEOLIAN DUNES',
    cycle: '风的一天',
    cycleEn: 'DESERT LIGHT',
    phases: [
      ['黎明', 'FIRST LIGHT', '低角度的晨光把细小沙纹也拉出长长的影子。', '#665247', '#ffc991'],
      ['正午', 'HIGH NOON', '从弧形沙脊移向坡面，亮沙上的细纹渐渐收紧。', '#71654c', '#fff3d2'],
      ['落日', 'GRAZING LIGHT', '贴着脊线看，逆光中的沙粒正越过棱边。', '#72504a', '#ffac72'],
      ['夜风', 'NIGHT WIND', '月色收窄了高光，背风坡的滑沙纹路在侧光中浮现。', '#394859', '#b9d5ff'],
    ],
  },
  isles: {
    collection: 'fantasy', title: '云上悬岛', en: 'THE DRIFTING ISLES', cycle: '云海一日', cycleEn: 'ABOVE THE CLOUDS',
    phases: [
      ['破晓', 'DAYBREAK', '晨光从岛侧照进来。沿着瀑布往下看，水流在触到云海前就散成飞雾。', '#536976', '#ffe5c2'],
      ['云涌', 'CLOUDBURST', '云层涌过悬崖下方，垂根和瀑布在云隙里时隐时现。', '#485c72', '#cee6ff'],
      ['金瀑', 'GOLDEN FALLS', '斜阳染亮水帘的边缘，岩层和垂根则沉入背光处。', '#785958', '#ffbb78'],
      ['星渡', 'STAR CROSSING', '岛屿在夜云中缓缓浮动，循着星迹看它穿过云海。', '#373958', '#becaff'],
    ],
  },
  grove: {
    collection: 'fantasy', title: '月孢幽林', en: 'MOONSPORE GROVE', cycle: '菌林夜语', cycleEn: 'FOREST AFTER DARK',
    phases: [
      ['微光', 'FIRST GLOW', '贴近苔床，抬头看菌盖边缘，细密的菌褶透出第一层冷光。', '#334c53', '#cae8eb'],
      ['孢雨', 'SPOREFALL', '孢子在高低错落的菌盖之间浮动，像一场缓慢的雨。', '#4e4869', '#d7c7ff'],
      ['共鸣', 'RESONANCE', '顺着地上的菌丝追一束光，看它从一簇蘑菇传向另一簇。', '#31585b', '#b3f5e5'],
      ['月眠', 'MOONSLUMBER', '夜色深了，亮起的菌褶在蕨叶和苔藓之间留下微光。', '#333c58', '#b9d5ff'],
    ],
  },
  orrery: {
    collection: 'fantasy', title: '星轨仪庭', en: 'THE ASTRAL ORRERY', cycle: '星仪运转', cycleEn: 'CELESTIAL MECHANICS',
    phases: [
      ['初校', 'CALIBRATION', '黄铜环托起一枚星核，细看仪环边缘密排的刻度。', '#59544e', '#ffe2b4'],
      ['巡星', 'PLANETARY TRANSIT', '小行星沿各自的轨道巡行，向侧面转动视角，可以看清仪环之间的距离。', '#405163', '#c8e6ff'],
      ['日蚀', 'ECLIPSE', '暗星移到光核前，亮边从黄铜环之间露出。', '#503e50', '#f8b58a'],
      ['归位', 'HOMECOMING', '环体收回倾角，细小的星屑围着仪心缓缓移动。', '#414851', '#e9d7af'],
    ],
  },
  ruins: {
    collection: 'aftermath', title: '沙埋旧城', en: 'THE BURIED TERMINUS', cycle: '荒城昼夜', cycleEn: 'THE LAST STATION',
    phases: [
      ['沙线', 'THE SAND LINE', '顺着半埋的铁轨望向站房。沙丘已经漫过站台，钟面还露在风里。', '#706456', '#ffe4b4'],
      ['沙墙', 'DUST FRONT', '沙粒贴着轨道疾行，卷起的尘带一阵阵掠过拱廊。', '#786450', '#ffd29a'],
      ['余晖', 'AFTERGLOW', '夕光掠过砖墙，把钟楼和拱窗的影子拉长到沙地上。', '#73534e', '#ffa773'],
      ['夜讯', 'LAST SIGNAL', '沿铁轨找一找：入夜以后，旧站还有一盏信号灯间歇亮起。', '#393c51', '#c5d4f6'],
    ],
  },
  harbor: {
    collection: 'aftermath', title: '永冻船坞', en: 'THE FROZEN HARBOR', cycle: '冰港残冬', cycleEn: 'LOCKED IN ICE',
    phases: [
      ['初封', 'FIRST FREEZE', '薄冰沿船壳合拢，锈红色的船身停在冰面与水道之间。', '#536b76', '#dfeeff'],
      ['白障', 'WHITEOUT', '雪粒横穿甲板，船舷和岸边的轮廓在飞雪中渐渐变淡。', '#64717a', '#e4eff3'],
      ['冰裂', 'PRESSURE CRACK', '俯看船旁的暗色水线，碎裂的冰板在边缘挤出一圈亮边。', '#425f6e', '#badff6'],
      ['极光', 'POLAR NIGHT', '港湾暗下去，极光在冰层与船桅上方缓缓舒展。', '#304553', '#abdcd4'],
    ],
  },
  ashwood: {
    collection: 'aftermath', title: '灰烬林地', en: 'THE CINDER WOOD', cycle: '灰土之后', cycleEn: 'AFTER THE ASH',
    phases: [
      ['灰落', 'ASHFALL', '灰白的火山灰落在断枝上，沿树皮的沟纹一层层积下。', '#615957', '#e7d2c1'],
      ['余烬', 'LIVE EMBERS', '焦木之间还有几条橙红的裂隙，偶尔送起一点火星。', '#59423f', '#eda879'],
      ['冷雨', 'COLD RAIN', '雨丝穿过枯枝，灰土被浸成深色，岩缝里的亮光也暗了下去。', '#415159', '#c3d6df'],
      ['新芽', 'FIRST FRONDS', '低头看焦木脚边，几片新生的蕨叶已经从灰土里舒展开来。', '#536353', '#f5e3ad'],
    ],
  },
};
