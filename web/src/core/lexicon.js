// 词汇库：颜色、对象规则、特征词 —— 纯 JS，前后端共用
export const COLORS = [
  { name: '红色', hex: '#E5482E', keys: ['大红色', '苹果红', '火红', '鲜红', '红色', '红'], avoid: /西红柿/ },
  { name: '橙色', hex: '#F58A27', keys: ['橘黄色', '橘色', '橙色', '橙'], avoid: /橙子|橙汁|柳橙/ },
  { name: '黄色', hex: '#F6C231', keys: ['金黄色', '柠檬黄', '明黄', '黄色', '黄'], avoid: /黄河|黄土/ },
  { name: '绿色', hex: '#3EA45B', keys: ['草绿色', '翠绿', '墨绿', '绿色', '草绿', '绿'] },
  { name: '青色', hex: '#1FA99B', keys: ['青色', '青绿', '青'], avoid: /青椒/ },
  { name: '蓝色', hex: '#3B7DE6', keys: ['天蓝色', '湖蓝色', '宝蓝色', '天蓝', '浅蓝', '深蓝', '蓝色', '蓝'] },
  { name: '紫色', hex: '#8B5CF6', keys: ['薰衣草紫', '紫色', '紫'] },
  { name: '粉色', hex: '#F48FB4', keys: ['樱花粉', '粉红色', '粉色', '粉'] },
  { name: '黑色', hex: '#2C2E3A', keys: ['乌黑', '黑色', '黑'] },
  { name: '白色', hex: '#F7F3EA', keys: ['雪白', '纯白', '奶白', '白色', '白'] },
  { name: '灰色', hex: '#98A1AE', keys: ['银灰色', '灰色', '灰'] },
  { name: '棕色', hex: '#9B6439', keys: ['咖啡色', '棕色', '褐色', '棕', '咖啡'] },
  { name: '米色', hex: '#EFE2CB', keys: ['米黄色', '米白色', '米色'] },
  { name: '金色', hex: '#E9B53C', keys: ['金色', '金'] },
  { name: '银色', hex: '#C9CFD9', keys: ['银色', '银'] },
];

// 更具体的规则放前面也无妨，匹配时按关键词长度优先
export const RULES = [
  // ---------- 交通 ----------
  { arch: 'vehicle', variant: 'fire', subject: '消防车', keys: ['消防车', '救火车'] },
  { arch: 'vehicle', variant: 'police', subject: '警车', keys: ['警车', '巡逻车'] },
  { arch: 'vehicle', variant: 'ambulance', subject: '救护车', keys: ['救护车', '急救车'] },
  { arch: 'vehicle', variant: 'bus', subject: '巴士', keys: ['双层巴士', '校车', '公交车', '巴士', '大巴'] },
  { arch: 'vehicle', variant: 'truck', subject: '卡车', keys: ['大卡车', '卡车', '货车', '工程车'] },
  { arch: 'vehicle', variant: 'sports', subject: '赛车', keys: ['跑车', '赛车', '小跑车'] },
  { arch: 'vehicle', variant: 'suv', subject: '越野车', keys: ['越野车', '吉普车', '吉普'] },
  { arch: 'vehicle', variant: 'train', subject: '小火车', keys: ['小火车', '火车', '蒸汽机车', '列车'] },
  { arch: 'vehicle', variant: 'car', subject: '小汽车', keys: ['小汽车', '汽车', '小轿车', '轿车', '小车', '车'] },

  { arch: 'aircraft', variant: 'helicopter', subject: '直升机', keys: ['直升飞机', '直升机'] },
  { arch: 'aircraft', variant: 'rocket', subject: '火箭', keys: ['小火箭', '火箭'] },
  { arch: 'aircraft', variant: 'spaceship', subject: '飞船', keys: ['宇宙飞船', '航天飞机', '飞船'] },
  { arch: 'aircraft', variant: 'plane', subject: '飞机', keys: ['大飞机', '客机', '战斗机', '飞机'] },

  { arch: 'water', variant: 'submarine', subject: '潜水艇', keys: ['潜水艇', '潜艇'] },
  { arch: 'water', variant: 'steamship', subject: '轮船', keys: ['大轮船', '游轮', '邮轮', '蒸汽船', '轮船'] },
  { arch: 'water', variant: 'yacht', subject: '小游艇', keys: ['小游艇', '快艇', '游艇'] },
  { arch: 'water', variant: 'sailboat', subject: '小帆船', keys: ['小帆船', '帆船', '小船', '船'] },

  // ---------- 动物 ----------
  { arch: 'animal', variant: 'panda', subject: '熊猫', keys: ['大熊猫', '熊猫'] },
  { arch: 'animal', variant: 'giraffe', subject: '长颈鹿', keys: ['长颈鹿'] },
  { arch: 'animal', variant: 'elephant', subject: '大象', keys: ['大象', '小象'] },
  { arch: 'animal', variant: 'penguin', subject: '企鹅', keys: ['小企鹅', '企鹅'] },
  { arch: 'animal', variant: 'dolphin', subject: '海豚', keys: ['小海豚', '海豚'] },
  { arch: 'animal', variant: 'whale', subject: '鲸鱼', keys: ['蓝鲸', '鲸鱼', '鲸'] },
  { arch: 'animal', variant: 'rabbit', subject: '小兔子', keys: ['小兔子', '兔子', '小白兔', '兔'] },
  { arch: 'animal', variant: 'dino', subject: '小恐龙', keys: ['霸王龙', '三角龙', '小恐龙', '恐龙'] },
  { arch: 'animal', variant: 'turtle', subject: '小乌龟', keys: ['小乌龟', '海龟', '乌龟', '龟'] },
  { arch: 'animal', variant: 'monkey', subject: '小猴子', keys: ['小猴子', '猴子', '小猴'] },
  { arch: 'animal', variant: 'frog', subject: '小青蛙', keys: ['小青蛙', '青蛙'] },
  { arch: 'animal', variant: 'lion', subject: '小狮子', keys: ['小狮子', '狮子'] },
  { arch: 'animal', variant: 'tiger', subject: '小老虎', keys: ['小老虎', '老虎'] },
  { arch: 'animal', variant: 'sheep', subject: '小绵羊', keys: ['小绵羊', '绵羊', '小羊'] },
  { arch: 'animal', variant: 'fox', subject: '小狐狸', keys: ['小狐狸', '狐狸'] },
  { arch: 'animal', variant: 'bear', subject: '小熊', keys: ['小棕熊', '北极熊', '小熊', '熊'] },
  { arch: 'animal', variant: 'cat', subject: '小猫', keys: ['小猫咪', '小猫', '猫咪', '猫'] },
  { arch: 'animal', variant: 'dog', subject: '小狗', keys: ['小狗', '柴犬', '柯基', '狗'] },
  { arch: 'animal', variant: 'chick', subject: '小鸡', keys: ['小黄鸡', '小鸡', '小鸭', '鸭子'] },
  { arch: 'animal', variant: 'bird', subject: '小鸟', keys: ['小鸟', '小鸟儿', '鸟'] },
  { arch: 'animal', variant: 'fish', subject: '小鱼', keys: ['小金鱼', '金鱼', '小鱼', '鱼'] },

  // ---------- 机器人 / 人物 ----------
  { arch: 'astronaut', variant: 'astronaut', subject: '宇航员', keys: ['宇航员', '航天员', '太空人'] },
  { arch: 'robot', variant: 'robot', subject: '机器人', keys: ['机器人', '机甲', '机械人', '变形金刚'] },

  // ---------- 建筑 ----------
  { arch: 'building', variant: 'castle', subject: '城堡', keys: ['小城堡', '城堡', '古堡', '宫殿'] },
  { arch: 'building', variant: 'school', subject: '学校', keys: ['教学楼', '学校'] },
  { arch: 'building', variant: 'hospital', subject: '医院', keys: ['医院', '诊所'] },
  { arch: 'building', variant: 'shop', subject: '小商店', keys: ['小商店', '商店', '超市', '小店', '便利店'] },
  { arch: 'building', variant: 'lighthouse', subject: '灯塔', keys: ['灯塔'] },
  { arch: 'building', variant: 'tower', subject: '高塔', keys: ['高塔', '钟楼', '铁塔', '塔'] },
  { arch: 'building', variant: 'house', subject: '小房子', keys: ['蘑菇屋', '小木屋', '小房子', '房子', '小屋', '房屋', '木屋', '树屋', '家'] },

  // ---------- 文具 ----------
  { arch: 'stationery', variant: 'pencil', subject: '铅笔', keys: ['彩色铅笔', '铅笔'] },
  { arch: 'stationery', variant: 'eraser', subject: '橡皮', keys: ['橡皮擦', '橡皮'] },
  { arch: 'stationery', variant: 'ruler', subject: '尺子', keys: ['直尺', '尺子', '尺'] },
  { arch: 'stationery', variant: 'schoolbag', subject: '书包', keys: ['小书包', '书包'] },
  { arch: 'stationery', variant: 'penholder', subject: '笔筒', keys: ['笔筒', '文具筒'] },

  // ---------- 美食 ----------
  { arch: 'food', variant: 'cake', subject: '蛋糕', keys: ['生日蛋糕', '小蛋糕', '蛋糕'] },
  { arch: 'food', variant: 'icecream', subject: '冰淇淋', keys: ['冰淇淋', '冰激凌', '雪糕'] },
  { arch: 'food', variant: 'burger', subject: '汉堡', keys: ['大汉堡', '汉堡包', '汉堡'] },
  { arch: 'food', variant: 'donut', subject: '甜甜圈', keys: ['甜甜圈', '面包圈'] },
  { arch: 'food', variant: 'watermelon', subject: '西瓜', keys: ['大西瓜', '西瓜'] },
  { arch: 'food', variant: 'apple', subject: '苹果', keys: ['红苹果', '苹果'] },
  { arch: 'food', variant: 'candy', subject: '糖果', keys: ['棒棒糖', '糖果'] },

  // ---------- 家具 ----------
  { arch: 'furniture', variant: 'chair', subject: '椅子', keys: ['小椅子', '椅子', '凳子'] },
  { arch: 'furniture', variant: 'table', subject: '桌子', keys: ['小桌子', '书桌', '桌子', '课桌'] },
  { arch: 'furniture', variant: 'bookshelf', subject: '书架', keys: ['小书架', '书架', '书柜'] },
  { arch: 'furniture', variant: 'lamp', subject: '台灯', keys: ['小台灯', '台灯', '落地灯'] },

  // ---------- 自然 ----------
  { arch: 'nature', variant: 'pepper', subject: '辣椒', keys: ['灯笼椒', '红辣椒', '小米辣', '甜椒', '彩椒', '尖椒', '辣椒', '青椒'] },
  { arch: 'nature', variant: 'eggplant', subject: '茄子', keys: ['紫茄子', '长茄子', '圆茄子', '茄子'] },
  { arch: 'nature', variant: 'carrot', subject: '胡萝卜', keys: ['胡萝卜'] },
  { arch: 'nature', variant: 'corn', subject: '玉米', keys: ['玉米棒', '苞米', '玉米'] },
  { arch: 'nature', variant: 'pumpkin', subject: '南瓜', keys: ['老南瓜', '大南瓜', '小南瓜', '南瓜'] },
  { arch: 'nature', variant: 'tomato', subject: '番茄', keys: ['西红柿', '番茄'] },
  { arch: 'nature', variant: 'tree', subject: '樱花树', keys: ['樱花树', '桃树', '苹果树', '橘子树', '果树'] },
  { arch: 'nature', variant: 'tree', subject: '大树', keys: ['圣诞树', '松树', '椰子树', '小树', '大树', '树'] },
  { arch: 'nature', variant: 'flower', subject: '花朵', keys: ['向日葵', '小花', '花朵', '花'] },
  { arch: 'nature', variant: 'mushroom', subject: '蘑菇', keys: ['小蘑菇', '蘑菇'] },
  { arch: 'nature', variant: 'cactus', subject: '仙人掌', keys: ['仙人掌', '多肉'] },

  // ---------- 太空 ----------
  { arch: 'space', variant: 'satellite', subject: '卫星', keys: ['空间站', '人造卫星', '卫星'] },
  { arch: 'space', variant: 'planet', subject: '星球', keys: ['土星', '地球', '行星', '星球'] },
  { arch: 'space', variant: 'moon', subject: '月球', keys: ['月亮', '月球'] },
  { arch: 'space', variant: 'sun', subject: '太阳', keys: ['太阳公公', '太阳'] },

  // ---------- 生活好物 ----------
  { arch: 'misc', variant: 'trophy', subject: '奖杯', keys: ['小奖杯', '奖杯'] },
  { arch: 'misc', variant: 'gift', subject: '礼物盒', keys: ['生日礼物', '礼物盒', '礼物'] },
  { arch: 'misc', variant: 'clock', subject: '小闹钟', keys: ['闹钟', '时钟', '钟表'] },
  { arch: 'misc', variant: 'balloon', subject: '气球', keys: ['热气球', '气球'] },
  { arch: 'misc', variant: 'umbrella', subject: '雨伞', keys: ['小雨伞', '雨伞', '伞'] },
  { arch: 'misc', variant: 'kite', subject: '风筝', keys: ['小风筝', '风筝'] },
];

// 关键词展开成平表，按长度降序（长词优先，例如“长颈鹿”优先于“鹿”，“消防车”优先于“车”）
const FLAT = [];
for (const r of RULES) for (const k of r.keys) FLAT.push({ key: k, arch: r.arch, variant: r.variant, subject: r.subject });
FLAT.sort((a, b) => b.key.length - a.key.length);
export const RULE_KEYS = FLAT;

export const FEATURE_LEXICON = [
  { id: 'wings', keys: ['翅膀', '会飞', '飞天', '飞行'] },
  { id: 'spoiler', keys: ['尾翼'] },
  { id: 'propeller', keys: ['螺旋桨', '竹蜻蜓'] },
  { id: 'hat', keys: ['生日帽', '皇冠', '帽子', '戴帽'] },
  { id: 'rainbow', keys: ['彩虹色', '七彩', '五颜六色', '彩虹'] },
  { id: 'stripes', keys: ['条纹', '斑纹'] },
  { id: 'spots', keys: ['斑点', '波点', '圆点'] },
  { id: 'stars', keys: ['星星', '星形', '小星星'] },
  { id: 'glow', keys: ['发光', '夜光', '荧光', '火焰'] },
  { id: 'smile', keys: ['微笑', '笑脸', '开心', '笑眯眯'] },
  { id: 'chimney', keys: ['烟囱'] },
  { id: 'smoke', keys: ['冒烟', '炊烟'] },
  { id: 'garden', keys: ['花园', '小花园', '院子', '篱笆', '草地'] },
  { id: 'flag', keys: ['国旗', '旗帜', '红旗', '旗子'] },
  { id: 'twoFloors', keys: ['两层', '二层', '双层', '二楼', '两层楼'] },
  { id: 'balcony', keys: ['阳台'] },
  { id: 'candle', keys: ['蜡烛'] },
  { id: 'cherry', keys: ['樱桃', '草莓', '水果'] },
  { id: 'sesame', keys: ['芝麻'] },
  { id: 'sprinkles', keys: ['彩针', '糖粒', '巧克力针'] },
  { id: 'ring', keys: ['光环', '星环', '土星环'] },
  { id: 'fruit', keys: ['结果', '果子', '苹果', '果实'] },
  { id: 'blossom', keys: ['樱花', '开满花', '粉色的花'] },
  { id: 'waves', keys: ['海浪', '浪花', '水波'] },
  { id: 'starsky', keys: ['星空', '宇宙', '太空'] },
];

export const MOD_LEXICON = [
  { id: 'big', keys: ['巨大', '超大', '很大', '大大的', '大号'] },
  { id: 'small', keys: ['迷你', '小小', '很小', '小号', '小巧'] },
  { id: 'tall', keys: ['高高', '高大', '很高'] },
  { id: 'long', keys: ['长长', '修长', '很长'] },
  { id: 'chubby', keys: ['圆滚滚', '圆润', '圆圆', '胖乎乎', '胖嘟嘟', '肥嘟嘟', '肉嘟嘟', '肥肥', '胖'] },
  { id: 'cute', keys: ['可爱', '萌萌', '卖萌', '卡通', '萌'] },
  { id: 'cool', keys: ['酷酷', '帅气', '炫酷', '酷'] },
  { id: 'bigEyes', keys: ['大眼睛', '眼睛大大'] },
  { id: 'bigWheels', keys: ['大轮子', '大车轮'] },
  { id: 'thin', keys: ['细细', '苗条', '瘦'] },
];

export const PROBLEM_LEXICON = ['会跑', '会飞', '会动', '能跑', '能飞', '会发光', '能装', '会游', '会跳', '会唱歌'];

export const NUM_MAP = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
