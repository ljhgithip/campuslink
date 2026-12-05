import type { GenericListConfig } from '../components/GenericList';
import { seedWants } from './seed';

export const lostFound: GenericListConfig = {
  title: '失物招领',
  icon: '🔍',
  storageKey: 'lostFound',
  fields: [
    { key: 'title', label: '物品名称', type: 'text' },
    { key: 'location', label: '地点', type: 'text' },
    { key: 'date', label: '时间', type: 'date' },
    { key: 'contact', label: '联系方式', type: 'text' },
    { key: 'desc', label: '描述', type: 'textarea' },
  ],
  seedData: [
    {
      id: 'lf1',
      title: '蓝色保温杯',
      location: '图书馆三楼靠窗座位',
      date: '2026-11-28',
      contact: '微信 xiaolin_2021',
      desc: '杯身有一道划痕，杯盖上贴了小猫贴纸，应该是自习时落下的。',
    },
    {
      id: 'lf2',
      title: '校园卡（同学甲）',
      location: '食堂二楼回收处',
      date: '2026-11-30',
      contact: '直接交到二食堂服务台',
      desc: '晚饭时在回收处捡到，卡面有保护套，已交给服务台阿姨。',
    },
    {
      id: 'lf3',
      title: '黑色折叠雨伞',
      location: '3 号楼 101 教室',
      date: '2026-11-27',
      contact: 'QQ 2023030303',
      desc: '伞柄上挂着灰色小挂绳，下课后忘在最后一排。',
    },
    {
      id: 'lf4',
      title: 'AirPods 左耳',
      location: '体育馆看台第三排',
      date: '2026-11-25',
      contact: '微信 panda_run',
      desc: '外壳有些磨损，充电盒还在，应该是看球赛时掉的。',
    },
    {
      id: 'lf5',
      title: '钥匙串（熊猫挂件）',
      location: '2 号楼楼下快递架',
      date: '2026-11-29',
      contact: '宿舍 205，敲门即可',
      desc: '三把钥匙加一个熊猫挂件，捡到后放在我宿舍了。',
    },
    {
      id: 'lf6',
      title: '高数笔记蓝本子',
      location: '实验楼 204',
      date: '2026-11-26',
      contact: '微信 study_cat',
      desc: '封面写了“期末必胜”，里面全是公式和错题，应该很着急。',
    },
  ],
};

export const errand: GenericListConfig = {
  title: '校园跑腿',
  icon: '🏃',
  storageKey: 'errand',
  fields: [
    { key: 'title', label: '事项', type: 'text' },
    { key: 'reward', label: '报酬（元）', type: 'number' },
    { key: 'route', label: '取送地点', type: 'text' },
    { key: 'deadline', label: '截止时间', type: 'date' },
    { key: 'note', label: '备注', type: 'textarea' },
  ],
  seedData: [
    {
      id: 'er1',
      title: '帮取快递送到 5 号楼',
      reward: 5,
      route: '菜鸟驿站 → 5 号楼宿舍',
      deadline: '2026-12-04',
      note: '两个小包裹，不重，晚上八点前送到即可。',
    },
    {
      id: 'er2',
      title: '代买晚饭送到图书馆',
      reward: 6,
      route: '二食堂 → 图书馆四楼',
      deadline: '2026-12-03',
      note: '一份番茄鸡蛋面，不要香菜，六点半前送到。',
    },
    {
      id: 'er3',
      title: '打印资料并送到教室',
      reward: 8,
      route: '打印店 → 3 号楼 302',
      deadline: '2026-12-05',
      note: '文件已发微信，双面打印 20 页，下午第一节课前送到。',
    },
    {
      id: 'er4',
      title: '帮还图书馆的书',
      reward: 3,
      route: '宿舍 → 图书馆还书处',
      deadline: '2026-12-06',
      note: '三本书已装袋，顺便帮我续借另外两本。',
    },
    {
      id: 'er5',
      title: '代取体育馆储物柜物品',
      reward: 4,
      route: '体育馆 → 1 号楼',
      deadline: '2026-12-04',
      note: '储物柜密码会私聊发你，是一副羽毛球拍。',
    },
    {
      id: 'er6',
      title: '帮忙排队买校庆纪念品',
      reward: 10,
      route: '活动中心门口 → 图书馆',
      deadline: '2026-12-08',
      note: '限购两件，排队大概半小时，辛苦费可再商量。',
    },
  ],
};

export const events: GenericListConfig = {
  title: '活动广场',
  icon: '🎪',
  storageKey: 'events',
  fields: [
    { key: 'title', label: '活动名称', type: 'text' },
    { key: 'time', label: '活动时间', type: 'date' },
    { key: 'place', label: '活动地点', type: 'text' },
    { key: 'organizer', label: '主办方', type: 'text' },
    { key: 'intro', label: '活动简介', type: 'textarea' },
  ],
  seedData: [
    {
      id: 'ev1',
      title: '校园歌手大赛初赛',
      time: '2026-12-10',
      place: '体育馆',
      organizer: '校学生会文艺部',
      intro: '不限曲风，自带伴奏，欢迎来给喜欢的选手应援。',
    },
    {
      id: 'ev2',
      title: '银杏季摄影展',
      time: '2026-12-06',
      place: '图书馆一层大厅',
      organizer: '摄影社',
      intro: '展出同学们拍摄的校园秋景，现场可以投票选出人气作品。',
    },
    {
      id: 'ev3',
      title: '周末夜跑团',
      time: '2026-12-05',
      place: '操场入口集合',
      organizer: '跑步协会',
      intro: '五公里轻松跑，配速六分左右，跑完一起吃夜宵。',
    },
    {
      id: 'ev4',
      title: '考研经验分享会',
      time: '2026-12-07',
      place: '3 号楼报告厅',
      organizer: '学业发展中心',
      intro: '邀请上岸的学长学姐分享复习节奏与择校经验，可现场提问。',
    },
    {
      id: 'ev5',
      title: '旧书漂流市集',
      time: '2026-12-12',
      place: '食堂门口小广场',
      organizer: '青年志愿者协会',
      intro: '带一本旧书来，换一本想看的书，剩余书籍将捐赠给乡村学校。',
    },
    {
      id: 'ev6',
      title: '心理讲座：和压力做朋友',
      time: '2026-12-09',
      place: '实验楼 101',
      organizer: '心理健康中心',
      intro: '聊聊期末压力与情绪调节，现场有匿名提问环节。',
    },
  ],
};

export const print: GenericListConfig = {
  title: '打印复印',
  icon: '🖨️',
  storageKey: 'print',
  fields: [
    { key: 'title', label: '打印内容', type: 'text' },
    { key: 'price', label: '价格（元）', type: 'number' },
    { key: 'pickupSpot', label: '取件点', type: 'text' },
    { key: 'note', label: '备注', type: 'textarea' },
  ],
  seedData: [
    {
      id: 'pr1',
      title: '课程论文 3 份',
      price: 6,
      pickupSpot: '图书馆一层打印店',
      note: 'A4 双面黑白，装订左上角，今晚九点前取。',
    },
    {
      id: 'pr2',
      title: '简历彩印 2 份',
      price: 5,
      pickupSpot: '3 号楼打印店',
      note: '铜版纸彩印，要清晰一点，明天面试用。',
    },
    {
      id: 'pr3',
      title: '实验报告装订',
      price: 8,
      pickupSpot: '实验楼 1 层服务点',
      note: '含封面胶装，共 12 页，格式已排版好。',
    },
    {
      id: 'pr4',
      title: '高数笔记扫描打印',
      price: 12,
      pickupSpot: '图书馆三层自助打印区',
      note: '手写笔记 20 页，黑白双面，尽量保持原比例。',
    },
    {
      id: 'pr5',
      title: '社团招新海报 A3',
      price: 10,
      pickupSpot: '活动中心打印室',
      note: '彩色 A3 两张，覆哑膜，周五前取。',
    },
    {
      id: 'pr6',
      title: '英语四级真题',
      price: 9,
      pickupSpot: '5 号楼楼下打印店',
      note: '最近五年真题，双面黑白，共 40 页。',
    },
  ],
};

export const buddy: GenericListConfig = {
  title: '搭子组队',
  icon: '🤝',
  storageKey: 'buddy',
  fields: [
    { key: 'title', label: '活动', type: 'text' },
    { key: 'time', label: '时间', type: 'date' },
    { key: 'place', label: '地点', type: 'text' },
    { key: 'note', label: '说明', type: 'textarea' },
  ],
  seedData: [
    {
      id: 'bd1',
      title: '操场夜跑搭子',
      time: '2026-12-05',
      place: '操场入口',
      note: '五公里轻松跑，配速六分左右，跑完一起去吃夜宵。',
    },
    {
      id: 'bd2',
      title: '图书馆自习搭子',
      time: '2026-12-06',
      place: '图书馆四楼',
      note: '早八到晚十，互相监督不摸鱼，中午一起吃饭。',
    },
    {
      id: 'bd3',
      title: '羽毛球双打缺一位',
      time: '2026-12-07',
      place: '体育馆二号场',
      note: '水平入门即可，主要是活动一下，球拍可借。',
    },
    {
      id: 'bd4',
      title: '食堂新窗口探店',
      time: '2026-12-08',
      place: '二食堂门口',
      note: '听说新开了砂锅窗口，想找两个人一起拼桌。',
    },
    {
      id: 'bd5',
      title: '考研互相监督',
      time: '2026-12-10',
      place: '3 号楼自习室',
      note: '每天早晚打卡，周末互相抽背政治和专业课。',
    },
    {
      id: 'bd6',
      title: '周末环湖骑行',
      time: '2026-12-12',
      place: '校门口集合',
      note: '全程约 20 公里，自带自行车，注意保暖。',
    },
  ],
};

export const qa: GenericListConfig = {
  title: '求助问答',
  icon: '🙋',
  storageKey: 'qa',
  fields: [
    { key: 'title', label: '问题', type: 'text' },
    { key: 'desc', label: '描述', type: 'textarea' },
    { key: 'tag', label: '标签', type: 'text' },
  ],
  seedData: [
    {
      id: 'qa1',
      title: '3 号楼自习室周末开放吗？',
      desc: '想找个安静的地方写课程论文，不知道周末开不开、几点关门。',
      tag: '校园生活',
    },
    {
      id: 'qa2',
      title: '校园卡丢了怎么补办？',
      desc: '在食堂附近弄丢了，补办需要带什么材料，大概多久能拿到？',
      tag: '办事指南',
    },
    {
      id: 'qa3',
      title: '四级听力耳机在哪里买？',
      desc: '考试要求用调频耳机，学校里有卖的吗，还是只能网上买？',
      tag: '学习',
    },
    {
      id: 'qa4',
      title: '宿舍电器功率限制是多少？',
      desc: '想买个小功率电煮锅，担心跳闸，有同学知道具体限制吗？',
      tag: '宿舍',
    },
    {
      id: 'qa5',
      title: '转专业需要什么条件？',
      desc: '大一在读，想转到计算机方向，成绩和名额大概是什么要求？',
      tag: '学业',
    },
    {
      id: 'qa6',
      title: '校医院周末上班吗？',
      desc: '有点感冒想去拿药，不知道周末校医院开不开门。',
      tag: '校园生活',
    },
  ],
};

// 求购专区：列表渲染、发布表单与校验全部复用 GenericList，
// 种子数据与 db.ts 的 seedWants 保持同一份来源。
export const wants: GenericListConfig = {
  title: '求购专区',
  icon: '📣',
  storageKey: 'wants',
  fields: [
    { key: 'title', label: '物品名', type: 'text' },
    { key: 'budget', label: '心理价位（元）', type: 'number' },
    { key: 'desc', label: '描述', type: 'textarea' },
    { key: 'deadline', label: '截止时间', type: 'date' },
  ],
  seedData: seedWants.map((want) => ({ ...want })),
};

// 搭子组队实体页：独立集合 buddies，学习/运动/饭搭子三类
export const buddies: GenericListConfig = {
  title: '搭子组队',
  icon: '🤝',
  storageKey: 'buddies',
  fields: [
    { key: 'title', label: '标题', type: 'text' },
    {
      key: 'type',
      label: '类型',
      type: 'select',
      options: ['学习搭子', '运动搭子', '饭搭子'],
    },
    { key: 'timePlace', label: '时间地点', type: 'text' },
    { key: 'desc', label: '描述', type: 'textarea' },
  ],
  seedData: [
    {
      id: 'bd1',
      title: '图书馆期末复习搭子',
      type: '学习搭子',
      timePlace: '本周六 9:00 · 图书馆三楼',
      desc: '一起准备期末复习，互相监督不摸鱼，中午可以一起去食堂。',
    },
    {
      id: 'bd2',
      title: '操场夜跑搭子',
      type: '运动搭子',
      timePlace: '每晚 8:30 · 东操场入口',
      desc: '五公里轻松跑，配速六分左右，新手也欢迎，跑完一起拉伸。',
    },
    {
      id: 'bd3',
      title: '羽毛球双打搭子',
      type: '运动搭子',
      timePlace: '周三 19:00 · 体育馆二楼',
      desc: '已有两人，想凑一场双打，球拍可以借，水平不限。',
    },
    {
      id: 'bd4',
      title: '一食堂探店饭搭子',
      type: '饭搭子',
      timePlace: '周五 12:00 · 一食堂门口',
      desc: '想试试新开的窗口，人多可以多点几个菜一起分。',
    },
    {
      id: 'bd5',
      title: '英语四级晨读搭子',
      type: '学习搭子',
      timePlace: '工作日 7:20 · 教学楼小花园',
      desc: '每天半小时背单词练听力，坚持到考试，互相打卡。',
    },
    {
      id: 'bd6',
      title: '周末骑行搭子',
      type: '运动搭子',
      timePlace: '周日 15:00 · 北门集合',
      desc: '环湖骑行约 20 公里，休闲速度，有车没车都可以聊。',
    },
  ],
};

